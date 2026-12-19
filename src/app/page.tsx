"use client";

import { useMemo, useState } from "react";
import { Studio, type StudioDraft } from "@/components/Studio";
import { Gallery } from "@/components/Gallery";
import { Usage } from "@/components/Usage";
import { SettingsPanel } from "@/components/SettingsPanel";
import { ChartIcon, GearIcon, GithubIcon, GridIcon, SparkIcon } from "@/components/icons";
import { historyStore, settingsStore, usageStore } from "@/lib/store";
import { fmtNumber } from "@/lib/format";
import { APP_URL } from "@/config/models";

type Tab = "studio" | "gallery" | "usage" | "settings";

const NAV: { id: Tab; label: string; icon: typeof SparkIcon }[] = [
  { id: "studio", label: "Studio", icon: SparkIcon },
  { id: "gallery", label: "Gallery", icon: GridIcon },
  { id: "usage", label: "Usage", icon: ChartIcon },
  { id: "settings", label: "Settings", icon: GearIcon },
];

const TITLES: Record<Tab, string> = {
  studio: "Studio",
  gallery: "Gallery",
  usage: "Usage",
  settings: "Settings",
};

export default function Home() {
  const [tab, setTab] = useState<Tab>("studio");
  const [draft, setDraft] = useState<{ v: number; data?: StudioDraft }>({ v: 0 });
  const history = historyStore.useValue();
  const usage = usageStore.useValue();
  const settings = settingsStore.useValue();

  const tokens = useMemo(() => usage.reduce((s, e) => s + (e.usage?.totalTokens ?? 0), 0), [usage]);
  const mode = `${settings.imageProvider === "cloudflare" ? "Cloudflare" : "Pollinations"}${settings.openrouterKey ? " + OpenRouter" : ""}`;

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <nav className="flex shrink-0 items-center gap-1 border-b border-line bg-panel px-3 py-2 md:w-56 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-3 md:py-4">
        <div className="mr-3 flex items-center gap-2 px-2 md:mb-6 md:mr-0">
          <span className="grid size-7 place-items-center rounded-lg bg-accent font-black text-accent-ink">h</span>
          <span className="text-base font-semibold tracking-tight">higgy</span>
        </div>
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition ${
              tab === id ? "bg-panel-2 text-text" : "text-muted hover:bg-panel-2/60 hover:text-text"
            }`}
          >
            <Icon />
            <span className="hidden sm:inline">{label}</span>
            {id === "gallery" && history.length > 0 && (
              <span className="ml-auto hidden rounded-full bg-line px-1.5 font-mono text-[10px] text-muted md:inline">{history.length}</span>
            )}
          </button>
        ))}
        <div className="ml-auto mt-auto hidden flex-col gap-3 px-2 md:ml-0 md:flex">
          <div className="rounded-lg border border-line p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className="size-1.5 rounded-full bg-ok" />
              {mode}
            </div>
            <div className="mt-1 font-mono text-sm">{fmtNumber(tokens)} tokens</div>
            <div className="text-[11px] text-faint">$0.00 spent</div>
          </div>
          <a href={APP_URL} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs text-faint hover:text-text">
            <GithubIcon width={14} height={14} /> Open source
          </a>
        </div>
      </nav>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-line px-5">
          <h1 className="text-sm font-semibold">{TITLES[tab]}</h1>
          <button
            onClick={() => setTab("usage")}
            className="flex items-center gap-2 rounded-full border border-line px-3 py-1 font-mono text-[11px] text-muted transition hover:text-text"
            title="Token usage"
          >
            <span className="size-1.5 rounded-full bg-accent" />
            {fmtNumber(tokens)} tok · {history.length} img
          </button>
        </header>
        {/* Kept mounted so a running generation survives a tab switch. */}
        <div className={tab === "studio" ? "contents" : "hidden"}>
          <Studio key={draft.v} draft={draft.data} />
        </div>
        {tab === "gallery" && (
          <Gallery
            onReuse={(g) => {
              setDraft((d) => ({
                v: d.v + 1,
                data: { idea: g.idea, prompt: "", presetId: g.presetId, shotId: g.shotId, aspectId: g.aspectId, seed: g.seed },
              }));
              setTab("studio");
            }}
          />
        )}
        {tab === "usage" && <Usage />}
        {tab === "settings" && <SettingsPanel />}
      </main>
    </div>
  );
}
