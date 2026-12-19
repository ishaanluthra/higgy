"use client";

import { useEffect, useState } from "react";
import { historyStore, removeGeneration } from "@/lib/store";
import { PRESETS, findPreset, findShot } from "@/lib/presets";
import { downloadImage, fmtMs, fmtTime } from "@/lib/format";
import type { Generation } from "@/lib/types";
import { ImageCard } from "@/components/ImageCard";
import { useImageSrc } from "@/lib/useImageSrc";
import { CloseIcon, CopyIcon, DownloadIcon, GridIcon, RedoIcon, TrashIcon } from "@/components/icons";

export function Gallery({ onReuse }: { onReuse: (g: Generation) => void }) {
  const history = historyStore.useValue();
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const items = filter === "all" ? history : history.filter((g) => g.presetId === filter);
  const open = history.find((g) => g.id === openId) ?? null;
  const usedPresets = PRESETS.filter((p) => history.some((g) => g.presetId === p.id));

  if (history.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
        <div className="mb-4 grid size-12 place-items-center rounded-xl bg-panel-2 text-muted">
          <GridIcon width={22} height={22} />
        </div>
        <h2 className="text-lg font-semibold tracking-tight">No images yet</h2>
        <p className="mt-1 text-sm text-muted">Everything you generate lands here. It is saved in this browser only.</p>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <div className="mb-5 flex flex-wrap items-center gap-1.5">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>
          All · {history.length}
        </FilterChip>
        {usedPresets.map((p) => (
          <FilterChip key={p.id} active={filter === p.id} onClick={() => setFilter(p.id)}>
            {p.name}
          </FilterChip>
        ))}
      </div>
      <div className="columns-2 gap-3 md:columns-3 xl:columns-4 [&>*]:mb-3 [&>*]:break-inside-avoid">
        {items.map((g) => (
          <ImageCard key={g.id} item={g} status="done" onOpen={() => setOpenId(g.id)} />
        ))}
      </div>
      {open && (
        <Lightbox
          item={open}
          onClose={() => setOpenId(null)}
          onReuse={() => onReuse(open)}
          onDelete={() => {
            removeGeneration(open.id);
            setOpenId(null);
          }}
        />
      )}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs transition ${
        active ? "border-accent bg-accent/10 text-accent" : "border-line text-muted hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}

function Lightbox({
  item,
  onClose,
  onReuse,
  onDelete,
}: {
  item: Generation;
  onClose: () => void;
  onReuse: () => void;
  onDelete: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const src = useImageSrc(item);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const rows: [string, string][] = [
    ["Look", findPreset(item.presetId).name],
    ["Shot", findShot(item.shotId).name],
    ["Size", `${item.width} × ${item.height}`],
    ["Seed", String(item.seed)],
    ["Engine", item.provider],
    ["Render time", item.ms ? fmtMs(item.ms) : "—"],
    ["Created", fmtTime(item.createdAt)],
  ];

  return (
    <div role="dialog" aria-modal="true" aria-label="Image details" className="fixed inset-0 z-50 flex bg-black/85 backdrop-blur-sm" onClick={onClose}>
      <div className="m-auto flex max-h-[92vh] w-[min(1200px,94vw)] flex-col overflow-hidden rounded-2xl border border-line bg-panel lg:flex-row" onClick={(e) => e.stopPropagation()}>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-black">
          {src && <img src={src} alt={item.prompt} className="max-h-[60vh] w-auto object-contain lg:max-h-[92vh]" />}
        </div>
        <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto p-5 lg:w-80">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Details</h2>
            <button onClick={onClose} className="rounded-md p-1 text-muted hover:text-text" aria-label="Close">
              <CloseIcon />
            </button>
          </div>
          <p className="rounded-lg border border-line bg-panel-2 p-3 text-xs leading-relaxed text-muted">{item.prompt}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-faint">{k}</dt>
                <dd className="text-right font-mono">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-auto grid grid-cols-2 gap-2">
            <ActionButton onClick={() => src && downloadImage(src, `higgy-${item.seed}`)} icon={<DownloadIcon width={15} height={15} />}>
              Download
            </ActionButton>
            <ActionButton
              onClick={() => {
                navigator.clipboard.writeText(item.prompt);
                setCopied(true);
              }}
              icon={<CopyIcon width={15} height={15} />}
            >
              {copied ? "Copied" : "Copy prompt"}
            </ActionButton>
            <ActionButton onClick={onReuse} icon={<RedoIcon width={15} height={15} />}>
              Reuse
            </ActionButton>
            <ActionButton onClick={onDelete} icon={<TrashIcon width={15} height={15} />} danger>
              Delete
            </ActionButton>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ActionButton({ onClick, icon, children, danger }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium transition hover:border-line-strong ${
        danger ? "text-bad" : ""
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
