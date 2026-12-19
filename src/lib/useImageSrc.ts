"use client";

import { useEffect, useState } from "react";
import { getImage } from "@/lib/imagedb";
import type { Generation } from "@/lib/types";

/** Resolves a generation to something an <img> can show: its URL, or a blob URL from IndexedDB. */
export function useImageSrc(item: Generation): string | null {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!item.stored) return;
    let url: string | null = null;
    let alive = true;
    getImage(item.id)
      .then((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setBlobUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [item.id, item.stored]);

  if (item.stored) return blobUrl;
  return item.url || null;
}
