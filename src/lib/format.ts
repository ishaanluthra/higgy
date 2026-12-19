export function fmtNumber(n: number) {
  return new Intl.NumberFormat("en", { notation: n >= 100_000 ? "compact" : "standard" }).format(n);
}

export function fmtMs(ms: number) {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function fmtUsd(n: number) {
  return `$${n.toFixed(n > 0 && n < 0.01 ? 4 : 2)}`;
}

export function fmtTime(ts: number) {
  return new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** "google/gemma-4-31b-it:free" -> "gemma-4-31b-it" */
export function shortModel(id: string) {
  return id.split("/").pop()?.replace(/:free$/, "") ?? id;
}

export async function downloadImage(url: string, name: string) {
  try {
    const blob = await (await fetch(url)).blob();
    const href = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href, download: `${name}.jpg` });
    a.click();
    URL.revokeObjectURL(href);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}
