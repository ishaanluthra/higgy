import { POLLINATIONS_IMAGE_BASE } from "@/config/models";

export type ImageProviderId = "pollinations" | "cloudflare";

export const IMAGE_PROVIDERS: Record<ImageProviderId, { name: string; model: string; note: string }> = {
  pollinations: {
    name: "Pollinations",
    model: "pollinations-classic",
    note: "No account. 1 image every 45 s per network.",
  },
  cloudflare: {
    name: "Cloudflare Workers AI",
    model: "@cf/black-forest-labs/flux-1-schnell",
    note: "Free account. About 10,000 neurons a day, fast FLUX images. Square output, no seed control.",
  },
};

/** Pollinations' free tier allows one image per IP at least this far apart. */
export const POLLINATIONS_COOLDOWN_MS = 46_000;

/** Pollinations generates on GET, so the image URL is the request. Free, no key. */
export function buildImageUrl(prompt: string, width: number, height: number, seed: number) {
  const params = new URLSearchParams({
    width: String(width),
    height: String(height),
    seed: String(seed),
    nologo: "true",
  });
  return `${POLLINATIONS_IMAGE_BASE}${encodeURIComponent(prompt)}?${params}`;
}

export function randomSeed() {
  return Math.floor(Math.random() * 2_000_000_000);
}
