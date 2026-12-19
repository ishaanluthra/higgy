/**
 * Provider and model configuration. OpenRouter's free model list changes
 * often, so the live list is fetched from /api/models; these are only the
 * preferred picks when they are still available.
 */
export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

export const PREFERRED_FREE_MODELS = [
  "google/gemma-4-31b-it:free",
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
];

/** Max OpenRouter models tried per request before falling back to Pollinations. */
export const MAX_OPENROUTER_ATTEMPTS = 3;

export const POLLINATIONS_TEXT_URL = "https://text.pollinations.ai/";
export const POLLINATIONS_IMAGE_BASE = "https://image.pollinations.ai/prompt/";

export const REQUEST_TIMEOUT_MS = 45_000;

export const APP_NAME = "Higgy";
export const APP_URL = "https://github.com/ishaanluthra/higgy";
