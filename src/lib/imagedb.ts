"use client";

/**
 * Images returned as bytes (not URLs) are kept in IndexedDB, which holds far
 * more than localStorage. Keyed by generation id.
 */
const DB = "higgy";
const STORE = "images";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const putImage = (id: string, blob: Blob) => run("readwrite", (s) => s.put(blob, id));
export const getImage = (id: string) => run<Blob | undefined>("readonly", (s) => s.get(id));
export const deleteImage = (id: string) => run("readwrite", (s) => s.delete(id));
export const clearImages = () => run("readwrite", (s) => s.clear());

export function base64ToBlob(b64: string, mime: string) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
