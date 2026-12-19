export type Preset = {
  id: string;
  name: string;
  tagline: string;
  fragment: string;
  /** Two CSS colors for the preset card swatch. */
  swatch: [string, string];
};

export const PRESETS: Preset[] = [
  { id: "none", name: "Raw", tagline: "Your prompt, untouched", fragment: "", swatch: ["#3f3f46", "#18181b"] },
  { id: "neon-noir", name: "Neon Noir", tagline: "Rain, neon, shadow", fragment: "neon-noir cinematography, rain-slicked streets, magenta and cyan neon reflections, deep shadows, anamorphic lens flare", swatch: ["#ff2bd6", "#1b1b6b"] },
  { id: "golden-hour", name: "Golden Hour", tagline: "Warm low sun", fragment: "golden hour light, warm backlight, long soft shadows, hazy atmosphere, 35mm film grain", swatch: ["#ffb347", "#b34700"] },
  { id: "blockbuster", name: "Blockbuster", tagline: "Teal & orange epic", fragment: "epic blockbuster film still, teal and orange grade, dramatic rim light, volumetric haze, shot on ARRI Alexa", swatch: ["#00a6a6", "#ff7a1a"] },
  { id: "film-35", name: "35mm Film", tagline: "Analog, grainy, honest", fragment: "shot on Kodak Portra 400, 35mm film, natural grain, slight halation, candid documentary feel", swatch: ["#d9b38c", "#6b4f3a"] },
  { id: "dreamcore", name: "Dreamcore", tagline: "Soft surreal haze", fragment: "dreamy surreal atmosphere, pastel palette, soft bloom, floating particles, ethereal light", swatch: ["#c4b5fd", "#f9a8d4"] },
  { id: "noir-bw", name: "Classic B&W", tagline: "High contrast mono", fragment: "black and white photograph, high contrast, hard key light, film noir shadows, silver gelatin print", swatch: ["#e4e4e7", "#09090b"] },
  { id: "cyber", name: "Cyber City", tagline: "Futurist megacity", fragment: "futuristic cyberpunk megacity, holographic signage, dense atmosphere, cinematic wide composition, ultra detailed", swatch: ["#22d3ee", "#7c3aed"] },
  { id: "product", name: "Studio Product", tagline: "Clean commercial", fragment: "premium commercial product photography, seamless backdrop, softbox lighting, crisp reflections, ultra sharp", swatch: ["#f4f4f5", "#a1a1aa"] },
  { id: "anime", name: "Anime Frame", tagline: "Hand-painted cel look", fragment: "anime film frame, hand-painted background, cel shading, vibrant sky, detailed lighting", swatch: ["#60a5fa", "#f472b6"] },
];

export type Shot = { id: string; name: string; fragment: string };

export const SHOTS: Shot[] = [
  { id: "auto", name: "Auto", fragment: "" },
  { id: "close", name: "Close-up", fragment: "tight close-up shot, shallow depth of field, 85mm lens" },
  { id: "wide", name: "Wide", fragment: "wide establishing shot, 24mm lens" },
  { id: "low", name: "Low angle", fragment: "low angle hero shot looking up" },
  { id: "aerial", name: "Aerial", fragment: "aerial drone shot from above" },
  { id: "dutch", name: "Dutch tilt", fragment: "dutch angle, tilted horizon, tense composition" },
  { id: "macro", name: "Macro", fragment: "extreme macro shot, fine detail, creamy bokeh" },
  { id: "ots", name: "Over shoulder", fragment: "over-the-shoulder shot, foreground framing" },
];

export type Aspect = { id: string; label: string; width: number; height: number };

export const ASPECTS: Aspect[] = [
  { id: "1:1", label: "1:1", width: 1024, height: 1024 },
  { id: "16:9", label: "16:9", width: 1344, height: 768 },
  { id: "9:16", label: "9:16", width: 768, height: 1344 },
  { id: "4:3", label: "4:3", width: 1152, height: 864 },
  { id: "3:4", label: "3:4", width: 864, height: 1152 },
  { id: "21:9", label: "21:9", width: 1536, height: 640 },
];

export function findPreset(id: string) {
  return PRESETS.find((p) => p.id === id) ?? PRESETS[0];
}

export function findShot(id: string) {
  return SHOTS.find((s) => s.id === id) ?? SHOTS[0];
}

export function findAspect(id: string) {
  return ASPECTS.find((a) => a.id === id) ?? ASPECTS[0];
}

/** Joins the base prompt with the preset and shot fragments. */
export function composePrompt(base: string, presetId: string, shotId: string) {
  return [base.trim(), findShot(shotId).fragment, findPreset(presetId).fragment]
    .filter(Boolean)
    .join(", ");
}
