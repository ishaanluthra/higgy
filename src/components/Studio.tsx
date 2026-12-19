"use client";

import { useState } from "react";
import { ASPECTS, PRESETS, SHOTS, composePrompt, findAspect } from "@/lib/presets";
import { IMAGE_PROVIDERS, POLLINATIONS_COOLDOWN_MS, buildImageUrl, randomSeed } from "@/lib/image";
import {
  addGenerations,
  cloudflareHeaders,
  historyStore,
  keyHeaders,
  logUsage,
  pollinationsStore,
  settingsStore,
  updateGeneration,
} from "@/lib/store";
import { base64ToBlob, putImage } from "@/lib/imagedb";
import { fmtMs, fmtNumber, shortModel } from "@/lib/format";
import type { EnhanceResult, Generation } from "@/lib/types";
import { LockIcon, SparkIcon, WandIcon } from "@/components/icons";
import { ImageCard, type CardStatus } from "@/components/ImageCard";

export type StudioDraft = Partial<Pick<Generation, "idea" | "prompt" | "presetId" | "shotId" | "aspectId" | "seed">>;

type Card = { status: CardStatus; readyAt?: number; error?: string };

const IDEAS = [
  "a lone astronaut walking through a field of glowing jellyfish at night",
  "an old fisherman mending nets in a stormy harbor",
  "a vintage sports car parked outside a diner in the desert",
  "a samurai standing in a bamboo forest during heavy rain",
];

class RetryLater extends Error {
  constructor(public seconds: number) {
    super(`Free limit reached, retry in ${seconds}s`);
  }
}

/**
 * Loads a Pollinations image through a plain <img> (a cross-origin fetch needs a
 * bot-check token). Over the free limit the server still answers with an image:
 * a fixed-size notice card. A size that does not match the request means that card.
 */
function loadPollinations(url: string, width: number, height: number) {
  return new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const off = (a: number, b: number) => Math.abs(a - b) / b > 0.05;
      if (off(img.naturalWidth, width) || off(img.naturalHeight, height)) {
        reject(new RetryLater(POLLINATIONS_COOLDOWN_MS / 1000));
      } else resolve();
    };
    img.onerror = () => reject(new Error("Pollinations: image failed to load"));
    img.src = url;
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Studio({ draft }: { draft?: StudioDraft }) {
  const settings = settingsStore.useValue();
  const history = historyStore.useValue();

  const [idea, setIdea] = useState(draft?.idea ?? "");
  const [prompt, setPrompt] = useState(draft?.prompt ?? "");
  const [presetId, setPresetId] = useState(draft?.presetId ?? "blockbuster");
  const [shotId, setShotId] = useState(draft?.shotId ?? "auto");
  const [aspectId, setAspectId] = useState(draft?.aspectId ?? "16:9");
  const [count, setCount] = useState(1);
  const [seedLocked, setSeedLocked] = useState(draft?.seed !== undefined);
  // 0 = not chosen yet; a random seed is drawn at generate time unless locked.
  const [seed, setSeed] = useState(draft?.seed ?? 0);

  const [enhancing, setEnhancing] = useState(false);
  const [lastEnhance, setLastEnhance] = useState<EnhanceResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<string[]>([]);
  const [cards, setCards] = useState<Record<string, Card>>({});

  const generating = Object.values(cards).some((c) => c.status === "loading" || c.status === "queued");
  const batchItems = batch
    .map((id) => history.find((g) => g.id === id))
    .filter((g): g is Generation => Boolean(g));
  const recent = history.filter((g) => !batch.includes(g.id)).slice(0, 8);

  async function enhance(source = idea): Promise<string | null> {
    if (!source.trim()) {
      setError("Write an idea first.");
      return null;
    }
    setEnhancing(true);
    setError(null);
    const started = Date.now();
    try {
      const res = await fetch("/api/enhance", {
        method: "POST",
        headers: { "content-type": "application/json", ...keyHeaders() },
        body: JSON.stringify({ idea: source, model: settings.textModel }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      const result = json as EnhanceResult;
      logUsage({ kind: "text", provider: result.provider, model: result.model, usage: result.usage, ms: result.ms, ok: true });
      setLastEnhance(result);
      setPrompt(result.prompt);
      return result.prompt;
    } catch (err) {
      const message = (err as Error).message;
      logUsage({ kind: "text", provider: "-", model: settings.textModel, ms: Date.now() - started, ok: false, error: message });
      setError(`Enhance failed: ${message}`);
      return null;
    } finally {
      setEnhancing(false);
    }
  }

  async function generate() {
    setError(null);
    let base = prompt.trim() || idea.trim();
    if (!base) {
      setError("Write an idea first.");
      return;
    }
    if (!prompt.trim() && settings.autoEnhance) base = (await enhance(idea)) ?? base;

    const provider = settings.imageProvider;
    const aspect = findAspect(aspectId);
    // Cloudflare's FLUX schnell endpoint returns square images only.
    const [width, height] = provider === "cloudflare" ? [1024, 1024] : [aspect.width, aspect.height];
    const finalPrompt = composePrompt(base, presetId, shotId);
    const baseSeed = seedLocked ? seed : randomSeed();
    if (!seedLocked) setSeed(baseSeed);

    const items: Generation[] = Array.from({ length: count }, (_, i) => ({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      prompt: finalPrompt,
      idea: idea.trim(),
      presetId,
      shotId,
      aspectId,
      width,
      height,
      seed: baseSeed + i,
      provider,
      model: IMAGE_PROVIDERS[provider].model,
      url: provider === "pollinations" ? buildImageUrl(finalPrompt, width, height, baseSeed + i) : "",
    }));
    addGenerations(items);
    setBatch(items.map((g) => g.id));
    setCards(Object.fromEntries(items.map((g) => [g.id, { status: "queued" as CardStatus }])));

    // One at a time: both free tiers limit parallel requests.
    for (const item of items) {
      const set = (card: Card) => setCards((c) => ({ ...c, [item.id]: card }));
      if (provider === "pollinations") {
        const readyAt = pollinationsStore.get().lastAt + POLLINATIONS_COOLDOWN_MS;
        if (readyAt > Date.now()) {
          set({ status: "queued", readyAt });
          await sleep(readyAt - Date.now());
        }
        pollinationsStore.set({ lastAt: Date.now() });
      }
      set({ status: "loading" });
      const started = Date.now();
      try {
        if (provider === "pollinations") {
          // On the limit card, wait out the cooldown and retry, at most twice.
          // The retry param changes the URL so the browser does not reuse the cached card.
          for (let attempt = 0; ; attempt++) {
            const url = attempt ? `${item.url}&retry=${attempt}` : item.url;
            try {
              await loadPollinations(url, item.width, item.height);
              if (attempt) updateGeneration(item.id, { url });
              break;
            } catch (err) {
              if (!(err instanceof RetryLater) || attempt >= 2) {
                throw err instanceof RetryLater ? new Error("Pollinations free limit reached. Try again in a minute.") : err;
              }
              const readyAt = Date.now() + err.seconds * 1000;
              set({ status: "queued", readyAt });
              await sleep(readyAt - Date.now());
              pollinationsStore.set({ lastAt: Date.now() });
              set({ status: "loading" });
            }
          }
        } else {
          const res = await fetch("/api/image", {
            method: "POST",
            headers: { "content-type": "application/json", ...cloudflareHeaders() },
            body: JSON.stringify({ prompt: item.prompt, seed: item.seed }),
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
          await putImage(item.id, base64ToBlob(json.image, json.mime));
          updateGeneration(item.id, { stored: true });
        }
        const ms = Date.now() - started;
        updateGeneration(item.id, { ms });
        logUsage({ kind: "image", provider: item.provider, model: item.model, ms, ok: true });
        set({ status: "done" });
      } catch (err) {
        const message = (err as Error).message;
        logUsage({ kind: "image", provider: item.provider, model: item.model, ms: Date.now() - started, ok: false, error: message });
        set({ status: "error", error: message });
      }
    }
  }

  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-[400px_1fr]">
      {/* Controls */}
      <section className="flex min-h-0 flex-col gap-6 overflow-y-auto border-b border-line p-5 lg:border-b-0 lg:border-r">
        <div className="flex flex-col gap-2">
          <label htmlFor="idea" className="text-xs font-medium uppercase tracking-wider text-muted">
            Idea
          </label>
          <textarea
            id="idea"
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) generate();
            }}
            rows={3}
            placeholder="Describe a shot…"
            className="resize-none rounded-lg border border-line bg-panel px-3 py-2.5 text-sm leading-relaxed outline-none transition placeholder:text-faint focus:border-line-strong"
          />
          {!idea && (
            <div className="flex flex-wrap gap-1.5">
              {IDEAS.slice(0, 3).map((s) => (
                <button
                  key={s}
                  onClick={() => setIdea(s)}
                  className="truncate rounded-full border border-line px-2.5 py-1 text-xs text-muted transition hover:border-line-strong hover:text-text"
                  style={{ maxWidth: "100%" }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => enhance()}
            disabled={enhancing || !idea.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm font-medium transition hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            <WandIcon />
            {enhancing ? "Enhancing…" : "Enhance with AI"}
          </button>
          {error && (
            <p role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs leading-relaxed text-bad">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label htmlFor="prompt" className="text-xs font-medium uppercase tracking-wider text-muted">
              Final prompt
            </label>
            {lastEnhance && (
              <span className="font-mono text-[11px] text-faint" title={lastEnhance.model}>
                {lastEnhance.usage.estimated ? "~" : ""}
                {fmtNumber(lastEnhance.usage.totalTokens)} tok · {shortModel(lastEnhance.model)} · {fmtMs(lastEnhance.ms)}
              </span>
            )}
          </div>
          <textarea
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            placeholder="Optional. Enhance fills this, or the idea is used as-is."
            className="resize-none rounded-lg border border-line bg-panel px-3 py-2.5 text-sm leading-relaxed outline-none transition placeholder:text-faint focus:border-line-strong"
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-muted">Look</span>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => setPresetId(p.id)}
                aria-pressed={presetId === p.id}
                className={`group flex items-center gap-2.5 rounded-lg border p-2 text-left transition ${
                  presetId === p.id ? "border-accent bg-panel-2" : "border-line hover:border-line-strong"
                }`}
              >
                <span
                  className="size-8 shrink-0 rounded-md"
                  style={{ background: `linear-gradient(135deg, ${p.swatch[0]}, ${p.swatch[1]})` }}
                />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{p.name}</span>
                  <span className="block truncate text-[11px] text-muted">{p.tagline}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-muted">Shot</span>
          <div className="flex flex-wrap gap-1.5">
            {SHOTS.map((s) => (
              <Chip key={s.id} active={shotId === s.id} onClick={() => setShotId(s.id)}>
                {s.name}
              </Chip>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-5">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Aspect</span>
            <div className="flex flex-wrap gap-1.5">
              {ASPECTS.map((a) => (
                <Chip key={a.id} active={aspectId === a.id} onClick={() => setAspectId(a.id)}>
                  {a.label}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Count</span>
            <div className="flex gap-1.5">
              {[1, 2, 4].map((n) => (
                <Chip key={n} active={count === n} onClick={() => setCount(n)}>
                  {n}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        <p className="-mt-3 text-[11px] leading-relaxed text-faint">
          Engine: <span className="text-muted">{IMAGE_PROVIDERS[settings.imageProvider].name}</span>.{" "}
          {IMAGE_PROVIDERS[settings.imageProvider].note} Change it in Settings.
        </p>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-muted">Seed</span>
          <input
            type="number"
            value={seed || ""}
            placeholder="random"
            onChange={(e) => {
              setSeed(Number(e.target.value) || 0);
              setSeedLocked(true);
            }}
            aria-label="Seed"
            className="w-36 rounded-md border border-line bg-panel px-2 py-1 font-mono text-xs outline-none focus:border-line-strong"
          />
          <button
            onClick={() => setSeedLocked((v) => !v)}
            aria-pressed={seedLocked}
            title={seedLocked ? "Seed locked: same seed every run" : "Seed unlocked: new seed every run"}
            className={`rounded-md border p-1.5 transition ${seedLocked ? "border-accent text-accent" : "border-line text-muted hover:text-text"}`}
          >
            <LockIcon width={14} height={14} />
          </button>
        </div>

        <div className="sticky bottom-0 -mx-5 -mb-5 mt-auto bg-gradient-to-t from-bg via-bg to-transparent px-5 pb-5 pt-6">
        <button
          onClick={generate}
          disabled={generating || enhancing}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-ink shadow-[0_8px_30px_-10px_var(--accent)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <SparkIcon />
          {generating ? "Generating…" : `Generate ${count} image${count > 1 ? "s" : ""}`}
          <kbd className="ml-1 rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px]">Ctrl ↵</kbd>
        </button>
        </div>
      </section>

      {/* Canvas */}
      <section className="min-h-0 overflow-y-auto p-5">
        {batchItems.length > 0 ? (
          <div className={`grid gap-4 ${batchItems.length > 1 ? "md:grid-cols-2" : ""}`}>
            {batchItems.map((g) => (
              <ImageCard key={g.id} item={g} {...(cards[g.id] ?? { status: "done" })} large />
            ))}
          </div>
        ) : (
          <EmptyCanvas />
        )}

        {recent.length > 0 && (
          <div className="mt-10">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">Recent</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {recent.map((g) => (
                <ImageCard key={g.id} item={g} status="done" />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-md border px-2.5 py-1 text-xs transition ${
        active ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:border-line-strong hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}

function EmptyCanvas() {
  return (
    <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-line text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-xl bg-panel-2 text-accent">
        <SparkIcon width={22} height={22} />
      </div>
      <h2 className="text-lg font-semibold tracking-tight">Direct your first shot</h2>
      <p className="mt-1 max-w-sm text-sm text-muted">
        Write an idea, pick a look and a shot, then generate. Images and prompt enhancing are free, with no key needed.
      </p>
    </div>
  );
}
