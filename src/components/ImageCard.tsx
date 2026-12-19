"use client";

import { useEffect, useState } from "react";
import { findPreset } from "@/lib/presets";
import { downloadImage, fmtMs } from "@/lib/format";
import { useImageSrc } from "@/lib/useImageSrc";
import type { Generation } from "@/lib/types";
import { DownloadIcon } from "@/components/icons";

export type CardStatus = "queued" | "loading" | "done" | "error";

type Props = {
  item: Generation;
  status: CardStatus;
  /** For queued cards: when the next free slot opens. */
  readyAt?: number;
  error?: string;
  large?: boolean;
  onOpen?: () => void;
};

function useCountdown(until?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}

export function ImageCard({ item, status, readyAt, error, large, onOpen }: Props) {
  const src = useImageSrc(item);
  const [loaded, setLoaded] = useState(false);
  const [broken, setBroken] = useState(false);
  const wait = useCountdown(status === "queued" ? readyAt : undefined);
  const pending = status === "queued" || status === "loading";
  const failed = status === "error" || broken;

  return (
    <figure
      className="group relative overflow-hidden rounded-xl border border-line bg-panel"
      style={{ aspectRatio: `${item.width} / ${item.height}` }}
    >
      {(!loaded || pending) && !failed && <div className="shimmer absolute inset-0" />}
      {pending && (
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
          {status === "loading" ? "Rendering…" : wait > 0 ? `Free slot in ${wait}s` : "Queued"}
        </span>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center p-4 text-center text-xs leading-relaxed text-muted">
          {error ?? "Image failed. The free tier may be busy; try again in a moment."}
        </div>
      )}
      {!pending && !failed && src && (
        <button
          onClick={onOpen}
          className={`absolute inset-0 block size-full ${onOpen ? "cursor-zoom-in" : "cursor-default"}`}
          disabled={!onOpen}
          aria-label="Open image"
        >
          <img
            src={src}
            alt={item.prompt}
            onLoad={() => setLoaded(true)}
            onError={() => setBroken(true)}
            className={`size-full object-cover transition duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        </button>
      )}
      {loaded && !failed && !pending && src && (
        <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 to-transparent p-3 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="min-w-0 text-[11px] text-white/80">
            <span className="font-medium text-white">{findPreset(item.presetId).name}</span>
            {large && <> · seed {item.seed}</>}
            {item.ms ? <> · {fmtMs(item.ms)}</> : null}
          </span>
          <button
            onClick={() => downloadImage(src, `higgy-${item.seed}`)}
            className="pointer-events-auto rounded-md bg-white/10 p-1.5 text-white backdrop-blur transition hover:bg-white/20"
            aria-label="Download image"
          >
            <DownloadIcon width={16} height={16} />
          </button>
        </figcaption>
      )}
    </figure>
  );
}
