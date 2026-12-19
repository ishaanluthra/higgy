"use client";

import { useSyncExternalStore } from "react";
import type { Generation, Settings, UsageEvent } from "@/lib/types";
import { clearImages, deleteImage } from "@/lib/imagedb";

/**
 * Tiny localStorage-backed stores. Everything Higgy remembers (key, history,
 * usage) lives only in this browser; nothing is sent to a database.
 */
function createStore<T>(storageKey: string, initial: T) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();

  function get(): T {
    if (cache === undefined) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        const parsed = raw ? (JSON.parse(raw) as T) : initial;
        // Objects merge over defaults so new settings fields get a value.
        cache = Array.isArray(initial) ? parsed : { ...initial, ...parsed };
      } catch {
        cache = initial;
      }
    }
    return cache as T;
  }

  function set(update: T | ((prev: T) => T)) {
    cache = typeof update === "function" ? (update as (prev: T) => T)(get()) : update;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(cache));
    } catch {
      // Storage full or blocked: keep the in-memory value for this session.
    }
    listeners.forEach((l) => l());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function useValue() {
    return useSyncExternalStore(subscribe, get, () => initial);
  }

  return { get, set, useValue };
}

export const DEFAULT_SETTINGS: Settings = {
  openrouterKey: "",
  textModel: "auto",
  autoEnhance: false,
  imageProvider: "pollinations",
  cfAccountId: "",
  cfToken: "",
};

export const settingsStore = createStore<Settings>("higgy:settings", DEFAULT_SETTINGS);
export const historyStore = createStore<Generation[]>("higgy:history", []);
export const usageStore = createStore<UsageEvent[]>("higgy:usage", []);

const MAX_HISTORY = 300;
const MAX_USAGE = 1000;

export function addGenerations(items: Generation[]) {
  historyStore.set((prev) => [...items, ...prev].slice(0, MAX_HISTORY));
}

export function updateGeneration(id: string, patch: Partial<Generation>) {
  historyStore.set((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
}

export function removeGeneration(id: string) {
  historyStore.set((prev) => prev.filter((g) => g.id !== id));
  deleteImage(id).catch(() => {});
}

export function clearHistory() {
  historyStore.set([]);
  clearImages().catch(() => {});
}

export function logUsage(event: Omit<UsageEvent, "id" | "at">) {
  usageStore.set((prev) => [{ ...event, id: crypto.randomUUID(), at: Date.now() }, ...prev].slice(0, MAX_USAGE));
}

/** Headers that carry the browser's own key to the server, if one is set. */
export function keyHeaders(): Record<string, string> {
  const key = settingsStore.get().openrouterKey.trim();
  return key ? { "x-openrouter-key": key } : {};
}

export function cloudflareHeaders(): Record<string, string> {
  const { cfAccountId, cfToken } = settingsStore.get();
  const h: Record<string, string> = {};
  if (cfAccountId.trim()) h["x-cf-account"] = cfAccountId.trim();
  if (cfToken.trim()) h["x-cf-token"] = cfToken.trim();
  return h;
}

/** When this browser last asked Pollinations for an image, for its cooldown. */
export const pollinationsStore = createStore<{ lastAt: number }>("higgy:pollinations", { lastAt: 0 });
