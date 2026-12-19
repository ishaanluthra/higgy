"use client";

import { useEffect, useMemo, useState } from "react";
import { keyHeaders, settingsStore, usageStore } from "@/lib/store";
import { fmtMs, fmtNumber, fmtTime, fmtUsd, shortModel } from "@/lib/format";
import type { KeyInfo, UsageEvent } from "@/lib/types";

const DAY = 86_400_000;

export function useKeyInfo() {
  const { openrouterKey } = settingsStore.useValue();
  const [info, setInfo] = useState<KeyInfo | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch("/api/key", { headers: keyHeaders() })
      .then((r) => r.json())
      .then((j: KeyInfo) => alive && setInfo(j))
      .catch((e: Error) => alive && setInfo({ source: "none", error: e.message }));
    return () => {
      alive = false;
    };
  }, [openrouterKey, version]);

  return { info, refresh: () => setVersion((v) => v + 1) };
}

function totals(events: UsageEvent[]) {
  const t = { requests: events.length, failed: 0, images: 0, textCalls: 0, prompt: 0, completion: 0, tokens: 0, cost: 0, ms: 0 };
  for (const e of events) {
    if (!e.ok) t.failed++;
    if (e.kind === "image" && e.ok) t.images++;
    if (e.kind === "text" && e.ok) t.textCalls++;
    t.prompt += e.usage?.promptTokens ?? 0;
    t.completion += e.usage?.completionTokens ?? 0;
    t.tokens += e.usage?.totalTokens ?? 0;
    t.cost += e.usage?.cost ?? 0;
    t.ms += e.ms;
  }
  return t;
}

export function Usage() {
  const events = usageStore.useValue();
  const { info, refresh } = useKeyInfo();
  const [now] = useState(() => Date.now());

  const all = useMemo(() => totals(events), [events]);
  const today = useMemo(() => totals(events.filter((e) => e.at > now - DAY)), [events, now]);

  const days = useMemo(() => {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 14 }, (_, i) => {
      const from = start.getTime() - (13 - i) * DAY;
      const evs = events.filter((e) => e.at >= from && e.at < from + DAY);
      return {
        label: new Date(from).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        tokens: evs.reduce((s, e) => s + (e.usage?.totalTokens ?? 0), 0),
        images: evs.filter((e) => e.kind === "image" && e.ok).length,
      };
    });
  }, [events, now]);
  const maxTokens = Math.max(1, ...days.map((d) => d.tokens));

  const byModel = useMemo(() => {
    const map = new Map<string, UsageEvent[]>();
    for (const e of events) {
      const k = `${e.provider}|${e.model}`;
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()]
      .map(([k, evs]) => ({ provider: k.split("|")[0], model: k.split("|")[1], kind: evs[0].kind, ...totals(evs) }))
      .sort((a, b) => b.requests - a.requests);
  }, [events]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <div className="mx-auto flex max-w-6xl flex-col gap-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Stat label="Tokens used" value={fmtNumber(all.tokens)} sub={`${fmtNumber(today.tokens)} in last 24h`} accent />
          <Stat label="Prompt / completion" value={`${fmtNumber(all.prompt)} / ${fmtNumber(all.completion)}`} sub="input / output tokens" />
          <Stat label="Images" value={fmtNumber(all.images)} sub={`${fmtNumber(today.images)} in last 24h`} />
          <Stat label="Requests" value={fmtNumber(all.requests)} sub={`${all.failed} failed`} />
          <Stat label="Cost" value={fmtUsd(all.cost)} sub="free models only" />
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <Panel title="Tokens per day" subtitle="Last 14 days">
            <div className="flex h-44 items-end gap-1.5">
              {days.map((d) => (
                <div key={d.label} className="group relative flex h-full flex-1 flex-col justify-end">
                  <div
                    className="rounded-t bg-accent/80 transition group-hover:bg-accent"
                    style={{ height: `${(d.tokens / maxTokens) * 100}%`, minHeight: d.tokens ? 3 : 1, opacity: d.tokens ? 1 : 0.25 }}
                  />
                  <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-panel-2 px-2 py-0.5 font-mono text-[10px] group-hover:block">
                    {fmtNumber(d.tokens)} tok · {d.images} img
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-faint">
              <span>{days[0].label}</span>
              <span>Today</span>
            </div>
          </Panel>

          <Panel title="OpenRouter key" subtitle="Live from OpenRouter" action={<button onClick={refresh} className="text-xs text-muted hover:text-text">Refresh</button>}>
            <KeyStatus info={info} />
          </Panel>
        </div>

        <Panel title="By provider and model">
          {byModel.length === 0 ? (
            <p className="text-sm text-muted">No requests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-faint">
                  <tr className="border-b border-line">
                    <th className="py-2 pr-4 font-medium">Model</th>
                    <th className="py-2 pr-4 font-medium">Provider</th>
                    <th className="py-2 pr-4 text-right font-medium">Requests</th>
                    <th className="py-2 pr-4 text-right font-medium">Tokens</th>
                    <th className="py-2 pr-4 text-right font-medium">Avg latency</th>
                    <th className="py-2 text-right font-medium">Cost</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {byModel.map((m) => (
                    <tr key={`${m.provider}${m.model}`} className="border-b border-line/60 last:border-0">
                      <td className="py-2 pr-4 font-sans" title={m.model}>{shortModel(m.model)}</td>
                      <td className="py-2 pr-4 text-muted">{m.provider}</td>
                      <td className="py-2 pr-4 text-right">{m.requests}</td>
                      <td className="py-2 pr-4 text-right">{m.kind === "image" ? "—" : fmtNumber(m.tokens)}</td>
                      <td className="py-2 pr-4 text-right">{fmtMs(m.ms / m.requests)}</td>
                      <td className="py-2 text-right">{fmtUsd(m.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel
          title="Activity"
          subtitle="Last 50 requests, stored in this browser"
          action={
            events.length > 0 && (
              <button onClick={() => confirm("Clear all usage history?") && usageStore.set([])} className="text-xs text-muted hover:text-bad">
                Clear
              </button>
            )
          }
        >
          {events.length === 0 ? (
            <p className="text-sm text-muted">Generate or enhance something and it shows up here.</p>
          ) : (
            <ul className="divide-y divide-line/60">
              {events.slice(0, 50).map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2 text-xs">
                  <span className={`size-1.5 shrink-0 rounded-full ${e.ok ? "bg-ok" : "bg-bad"}`} />
                  <span className="w-12 shrink-0 text-faint">{e.kind}</span>
                  <span className="min-w-0 flex-1 truncate" title={e.error ?? e.model}>
                    {shortModel(e.model)} {e.error && <span className="text-bad">· {e.error}</span>}
                  </span>
                  <span className="shrink-0 font-mono text-muted">{e.usage ? `${fmtNumber(e.usage.totalTokens)} tok` : ""}</span>
                  <span className="w-14 shrink-0 text-right font-mono text-muted">{fmtMs(e.ms)}</span>
                  <span className="hidden w-28 shrink-0 text-right text-faint sm:block">{fmtTime(e.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

export function KeyStatus({ info }: { info: KeyInfo | null }) {
  if (!info) return <div className="shimmer h-24 rounded-lg" />;
  if (info.source === "none") {
    return (
      <p className="text-sm text-muted">
        No key set. Higgy is running in <span className="text-text">free mode</span> on Pollinations. Add a free OpenRouter key in Settings to pick from OpenRouter&apos;s free models.
      </p>
    );
  }
  if (info.source === "server") {
    return (
      <p className="text-sm text-muted">
        Using this server&apos;s OpenRouter key. Its spend and limits are visible only to the host. Add your own key in Settings to see yours here.
      </p>
    );
  }
  if (info.error) {
    return (
      <p className="text-sm text-bad">
        Key check failed: {info.error}
      </p>
    );
  }
  const rows: [string, string][] = [
    ["Source", info.source === "browser" ? "This browser" : "Server .env"],
    ["Label", info.label ?? "—"],
    ["Spent", fmtUsd(info.usage ?? 0)],
    ["Credit limit", info.limit == null ? "None" : fmtUsd(info.limit)],
    ["Remaining", info.limitRemaining == null ? "—" : fmtUsd(info.limitRemaining)],
    ["Tier", info.isFreeTier ? "Free" : "Paid credits"],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-faint">{k}</dt>
          <dd className="truncate text-right font-mono">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</div>
      <div className={`mt-2 font-mono text-2xl font-semibold tracking-tight ${accent ? "text-accent" : ""}`}>{value}</div>
      <div className="mt-1 text-[11px] text-faint">{sub}</div>
    </div>
  );
}

function Panel({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-panel p-4">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle && <p className="text-[11px] text-faint">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
