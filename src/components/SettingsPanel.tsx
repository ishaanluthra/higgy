"use client";

import { useEffect, useState } from "react";
import { clearHistory, settingsStore, usageStore } from "@/lib/store";
import { IMAGE_PROVIDERS, type ImageProviderId } from "@/lib/image";
import { shortModel } from "@/lib/format";
import { KeyStatus, useKeyInfo } from "@/components/Usage";

type FreeModel = { id: string; name: string; context: number };

export function SettingsPanel() {
  const settings = settingsStore.useValue();
  const { info, refresh } = useKeyInfo();
  const [draftKey, setDraftKey] = useState(settings.openrouterKey);
  const [show, setShow] = useState(false);
  const [models, setModels] = useState<FreeModel[] | null>(null);

  useEffect(() => {
    fetch("/api/models")
      .then((r) => r.json())
      .then((j: { models: FreeModel[] }) => setModels(j.models))
      .catch(() => setModels([]));
  }, []);

  const update = (patch: Partial<typeof settings>) => settingsStore.set((s) => ({ ...s, ...patch }));

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <Section
          title="OpenRouter key"
          desc="Optional. Without a key Higgy uses Pollinations for free. With a free OpenRouter key you can pick any of OpenRouter's free models. The key is stored only in this browser and sent only to this app's server, which forwards it to OpenRouter."
        >
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              update({ openrouterKey: draftKey.trim() });
            }}
          >
            <input
              type={show ? "text" : "password"}
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="sk-or-v1-…"
              autoComplete="off"
              spellCheck={false}
              aria-label="OpenRouter API key"
              className="min-w-0 flex-1 rounded-lg border border-line bg-panel-2 px-3 py-2 font-mono text-sm outline-none focus:border-line-strong"
            />
            <button type="button" onClick={() => setShow((v) => !v)} className="rounded-lg border border-line px-3 text-xs text-muted hover:text-text">
              {show ? "Hide" : "Show"}
            </button>
            <button type="submit" className="rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:brightness-110">
              Save
            </button>
          </form>
          {settings.openrouterKey && (
            <button
              onClick={() => {
                setDraftKey("");
                update({ openrouterKey: "" });
              }}
              className="mt-2 text-xs text-muted hover:text-bad"
            >
              Remove saved key
            </button>
          )}
          <div className="mt-4 rounded-lg border border-line bg-panel-2 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium">Key status</span>
              <button onClick={refresh} className="text-xs text-muted hover:text-text">
                Check
              </button>
            </div>
            <KeyStatus info={info} />
          </div>
          <details className="mt-4 text-sm text-muted">
            <summary className="cursor-pointer text-text">How to get a free OpenRouter key</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Go to <a className="text-accent hover:underline" href="https://openrouter.ai" target="_blank" rel="noreferrer">openrouter.ai</a> and sign in (Google or GitHub works).</li>
              <li>Open <a className="text-accent hover:underline" href="https://openrouter.ai/settings/keys" target="_blank" rel="noreferrer">Settings → Keys</a> and click <em>Create API Key</em>.</li>
              <li>Name it &quot;higgy&quot; and create it. Don&apos;t add a card or credits.</li>
              <li>Copy the key (starts with <code className="font-mono">sk-or-v1-</code>) and paste it above.</li>
            </ol>
            <p className="mt-2">You never need to add credits. Models ending in <code className="font-mono">:free</code> cost nothing but are rate-limited.</p>
          </details>
        </Section>

        <Section title="Image engine" desc="Both options are free. Pollinations needs nothing. Cloudflare needs a free account but is much faster and has no 45-second wait.">
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(IMAGE_PROVIDERS) as ImageProviderId[]).map((id) => (
              <button
                key={id}
                onClick={() => update({ imageProvider: id })}
                aria-pressed={settings.imageProvider === id}
                className={`rounded-lg border p-3 text-left transition ${
                  settings.imageProvider === id ? "border-accent bg-panel-2" : "border-line hover:border-line-strong"
                }`}
              >
                <span className="block text-sm font-medium">{IMAGE_PROVIDERS[id].name}</span>
                <span className="mt-0.5 block text-xs text-muted">{IMAGE_PROVIDERS[id].note}</span>
              </button>
            ))}
          </div>
          {settings.imageProvider === "cloudflare" && (
            <div className="mt-4 flex flex-col gap-2">
              <input
                value={settings.cfAccountId}
                onChange={(e) => update({ cfAccountId: e.target.value.trim() })}
                placeholder="Account ID (32 characters)"
                autoComplete="off"
                spellCheck={false}
                aria-label="Cloudflare account ID"
                className="rounded-lg border border-line bg-panel-2 px-3 py-2 font-mono text-sm outline-none focus:border-line-strong"
              />
              <input
                type="password"
                value={settings.cfToken}
                onChange={(e) => update({ cfToken: e.target.value.trim() })}
                placeholder="API token with Workers AI permission"
                autoComplete="off"
                spellCheck={false}
                aria-label="Cloudflare API token"
                className="rounded-lg border border-line bg-panel-2 px-3 py-2 font-mono text-sm outline-none focus:border-line-strong"
              />
              <p className="text-xs text-faint">
                Leave both empty if the server has <code className="font-mono">CLOUDFLARE_ACCOUNT_ID</code> and{" "}
                <code className="font-mono">CLOUDFLARE_API_TOKEN</code> set. Saved only in this browser.
              </p>
              <details className="text-sm text-muted">
                <summary className="cursor-pointer text-text">How to get free Cloudflare keys</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  <li>Sign up free at <a className="text-accent hover:underline" href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noreferrer">dash.cloudflare.com</a>. No card needed.</li>
                  <li>In the dashboard open <em>AI → Workers AI</em> and choose <em>Use REST API</em>.</li>
                  <li>Click <em>Create a Workers AI API Token</em>, then copy the token.</li>
                  <li>Copy the <em>Account ID</em> shown on the same page.</li>
                  <li>Paste both above. The free plan includes a daily allowance of Workers AI usage.</li>
                </ol>
              </details>
            </div>
          )}
        </Section>

        <Section title="Text model" desc="Used by Enhance. Auto tries the best free model, then falls back to others, then to Pollinations.">
          <select
            value={settings.textModel}
            onChange={(e) => update({ textModel: e.target.value })}
            aria-label="Text model"
            className="w-full rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm outline-none focus:border-line-strong"
          >
            <option value="auto">Auto (recommended)</option>
            {models?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name || shortModel(m.id)} · {Math.round(m.context / 1000)}k ctx
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-faint">
            {models === null
              ? "Loading free models…"
              : `${models.length} free OpenRouter models available right now.${settings.openrouterKey || info?.source === "server" ? "" : " A key is needed to use them; without one, Pollinations is used."}`}
          </p>
        </Section>

        <Section title="Generation" desc="">
          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span>
              <span className="block text-sm">Auto-enhance</span>
              <span className="block text-xs text-muted">Enhance the idea with AI before every generation when the final prompt is empty.</span>
            </span>
            <input
              type="checkbox"
              checked={settings.autoEnhance}
              onChange={(e) => update({ autoEnhance: e.target.checked })}
              className="size-4 accent-[var(--accent)]"
            />
          </label>
        </Section>

        <Section title="Local data" desc="History and usage live in this browser's storage. Nothing is uploaded to a database.">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => confirm("Delete all images from history?") && clearHistory()} className="rounded-lg border border-line px-3 py-2 text-xs hover:border-bad hover:text-bad">
              Clear gallery
            </button>
            <button onClick={() => confirm("Clear all usage history?") && usageStore.set([])} className="rounded-lg border border-line px-3 py-2 text-xs hover:border-bad hover:text-bad">
              Clear usage
            </button>
          </div>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-panel p-5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {desc && <p className="mt-1 text-xs leading-relaxed text-muted">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
