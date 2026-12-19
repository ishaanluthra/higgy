export type TokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** USD cost reported by the provider; 0 for free models. */
  cost: number;
  /** True when the provider reported no usage and the counts are estimates. */
  estimated?: boolean;
};

export type EnhanceResult = {
  prompt: string;
  provider: "openrouter" | "pollinations";
  model: string;
  usage: TokenUsage;
  ms: number;
};

export type UsageEvent = {
  id: string;
  at: number;
  kind: "text" | "image";
  provider: string;
  model: string;
  usage?: TokenUsage;
  ms: number;
  ok: boolean;
  error?: string;
};

export type Generation = {
  id: string;
  createdAt: number;
  prompt: string;
  idea: string;
  presetId: string;
  shotId: string;
  aspectId: string;
  width: number;
  height: number;
  seed: number;
  provider: string;
  model: string;
  /** Remote URL, or "" when the image bytes are stored in IndexedDB. */
  url: string;
  stored?: boolean;
  ms?: number;
};

export type Settings = {
  openrouterKey: string;
  textModel: string; // "auto" or an OpenRouter model id
  autoEnhance: boolean;
  imageProvider: "pollinations" | "cloudflare";
  cfAccountId: string;
  cfToken: string;
};

export type KeyInfo = {
  source: "browser" | "server" | "none";
  label?: string;
  usage?: number;
  limit?: number | null;
  limitRemaining?: number | null;
  isFreeTier?: boolean;
  error?: string;
};
