import "server-only";
import {
  MAX_OPENROUTER_ATTEMPTS,
  OPENROUTER_BASE,
  POLLINATIONS_TEXT_URL,
  PREFERRED_FREE_MODELS,
  REQUEST_TIMEOUT_MS,
  APP_NAME,
  APP_URL,
} from "@/config/models";
import { cacheLife } from "next/cache";
import type { EnhanceResult, TokenUsage } from "@/lib/types";

const SYSTEM_PROMPT = `You write prompts for an AI image generator, like a film cinematographer.
Rewrite the user's idea into ONE vivid image prompt of at most 70 words.
Cover subject, setting, lighting, lens or framing, color and mood.
Output only the prompt text: no quotes, no preamble, no lists.`;

export type FreeModel = { id: string; name: string; context: number };

type ChatResponse = {
  model?: string;
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number; cost?: number };
  error?: { message?: string; metadata?: { raw?: unknown; provider_name?: string } };
};

export class ProviderError extends Error {
  /** `detail` is the provider's raw error: for the server log only, never the client. */
  constructor(message: string, public status = 502, public detail?: string) {
    super(message);
  }
}

/** Live list of OpenRouter models whose id ends in ":free". Public endpoint, no key. */
export async function listFreeModels(): Promise<FreeModel[]> {
  "use cache";
  cacheLife("hours");
  const res = await fetch(`${OPENROUTER_BASE}/models`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!res.ok) throw new ProviderError(`OpenRouter models list failed (${res.status})`);
  const json = (await res.json()) as {
    data: { id: string; name: string; context_length: number; architecture?: { output_modalities?: string[] } }[];
  };
  return json.data
    .filter((m) => m.id.endsWith(":free") && (m.architecture?.output_modalities ?? ["text"]).includes("text"))
    .map((m) => ({ id: m.id, name: m.name, context: m.context_length }))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
}

/** Free models that just failed (rate-limited, empty reply) are skipped for a while. */
const MODEL_COOLDOWN_MS = 2 * 60_000;
const coolingUntil = new Map<string, number>();

function isCooling(id: string) {
  return (coolingUntil.get(id) ?? 0) > Date.now();
}

function rank(id: string) {
  const i = PREFERRED_FREE_MODELS.indexOf(id);
  return i === -1 ? PREFERRED_FREE_MODELS.length : i;
}

function toUsage(u: ChatResponse["usage"]): TokenUsage {
  const promptTokens = u?.prompt_tokens ?? 0;
  const completionTokens = u?.completion_tokens ?? 0;
  return {
    promptTokens,
    completionTokens,
    totalTokens: u?.total_tokens ?? promptTokens + completionTokens,
    cost: u?.cost ?? 0,
  };
}

function cleanPrompt(text: string) {
  return text.trim().replace(/^["'`]+|["'`]+$/g, "").replace(/\s+/g, " ");
}

async function chat(url: string, headers: Record<string, string>, body: object) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const json = (await res.json().catch(() => ({}))) as ChatResponse;
  const content = json.choices?.[0]?.message?.content;
  if (!res.ok || !content) {
    const raw = json.error?.metadata?.raw;
    const detail = raw ? String(typeof raw === "string" ? raw : JSON.stringify(raw)).slice(0, 300) : undefined;
    const reason = json.error?.message ?? (res.ok ? "empty reply" : `HTTP ${res.status}`);
    throw new ProviderError(reason, res.status, detail);
  }
  return { json, content };
}

async function enhanceWithOpenRouter(idea: string, model: string, key: string): Promise<EnhanceResult> {
  const started = Date.now();
  const { json, content } = await chat(
    `${OPENROUTER_BASE}/chat/completions`,
    { authorization: `Bearer ${key}`, "HTTP-Referer": APP_URL, "X-Title": APP_NAME },
    {
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: idea },
      ],
      // Reasoning models spend tokens thinking before they answer; leave room,
      // and ask OpenRouter to keep the thinking out of the reply.
      max_tokens: 1500,
      reasoning: { effort: "low", exclude: true },
      temperature: 0.8,
      usage: { include: true },
    },
  );
  return {
    prompt: cleanPrompt(content),
    provider: "openrouter",
    model: json.model ?? model,
    usage: toUsage(json.usage),
    ms: Date.now() - started,
  };
}

/** Rough count for providers that report no usage: ~4 characters per token. */
function estimateTokens(text: string) {
  return Math.ceil(text.length / 4);
}

/**
 * Keyless fallback. Pollinations' simple GET endpoint needs no account but is
 * rate-limited per network and reports no token usage, so usage is estimated.
 */
async function enhanceWithPollinations(idea: string): Promise<EnhanceResult> {
  const started = Date.now();
  const url = `${POLLINATIONS_TEXT_URL}${encodeURIComponent(idea)}?${new URLSearchParams({ system: SYSTEM_PROMPT })}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), cache: "no-store" });
  const text = await res.text();
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      message = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? message;
    } catch {}
    throw new ProviderError(message, res.status);
  }
  const prompt = cleanPrompt(text);
  const promptTokens = estimateTokens(SYSTEM_PROMPT + idea);
  const completionTokens = estimateTokens(prompt);
  return {
    prompt,
    provider: "pollinations",
    model: "pollinations-text",
    usage: { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens, cost: 0, estimated: true },
    ms: Date.now() - started,
  };
}

/**
 * Rewrites an idea into a cinematic prompt. With an OpenRouter key it tries
 * the chosen free model, then other free models; without one, or when all
 * of those fail, it uses Pollinations, which needs no key.
 */
export async function enhancePrompt(idea: string, model: string, key: string | null) {
  // Only free models, ever: a caller must not be able to spend credits on a key.
  if (model && model !== "auto" && !model.endsWith(":free")) {
    throw new ProviderError("Only free models (ids ending in :free) are allowed.", 400);
  }
  const attempts: string[] = [];
  if (key) {
    let candidates: string[] = [];
    try {
      candidates = (await listFreeModels()).map((m) => m.id);
    } catch {
      candidates = PREFERRED_FREE_MODELS;
    }
    if (model && model !== "auto" && !candidates.includes(model)) {
      throw new ProviderError(`${model} is not in OpenRouter's current free model list.`, 400);
    }
    const rest = candidates.filter((c) => c !== model);
    // Healthy models first; cooling ones stay at the end as a last resort.
    const ordered = [...rest.filter((c) => !isCooling(c)), ...rest.filter(isCooling)];
    const order = model && model !== "auto" ? [model, ...ordered] : ordered;
    for (const m of order.slice(0, MAX_OPENROUTER_ATTEMPTS)) {
      try {
        return { result: await enhanceWithOpenRouter(idea, m, key), attempts };
      } catch (err) {
        attempts.push(`${m}: ${(err as Error).message}`);
        if (err instanceof ProviderError && err.detail) logProviderError(`enhance ${m}`, err.detail);
        // Cooldown is shared by every caller, so only model-side failures count
        // (rate limit, server error, empty reply), never a caller's bad key.
        const status = err instanceof ProviderError ? err.status : 0;
        if (status === 429 || status >= 500 || (status >= 200 && status < 300)) {
          coolingUntil.set(m, Date.now() + MODEL_COOLDOWN_MS);
        }
        // A bad key fails the same way on every model.
        if (err instanceof ProviderError && err.status === 401) break;
      }
    }
  }
  try {
    return { result: await enhanceWithPollinations(idea), attempts };
  } catch (err) {
    attempts.push(`pollinations: ${(err as Error).message}`);
    const hint = key ? "" : " Add a free OpenRouter key in Settings for reliable enhancing.";
    throw new ProviderError(`${attempts.join(" | ").replace(/\.?$/, ".")}${hint}`);
  }
}

/** Key details from OpenRouter: spend, limit and free-tier flag. */
export async function getKeyInfo(key: string) {
  const res = await fetch(`${OPENROUTER_BASE}/key`, {
    headers: { authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: { label?: string; usage?: number; limit?: number | null; limit_remaining?: number | null; is_free_tier?: boolean };
    error?: { message?: string };
  };
  if (!res.ok || !json.data) throw new ProviderError(json.error?.message ?? `HTTP ${res.status}`, res.status);
  return {
    label: json.data.label,
    usage: json.data.usage ?? 0,
    limit: json.data.limit ?? null,
    limitRemaining: json.data.limit_remaining ?? null,
    isFreeTier: json.data.is_free_tier,
  };
}

/** Logs a provider failure for the host, with anything key-like masked. */
export function logProviderError(route: string, message: string) {
  const safe = message.replace(/(sk-or-v1-|sk_|Bearer\s+)[\w-]+/g, "$1***");
  console.error(`[higgy] ${route}: ${safe}`);
}

/** Browser-supplied key wins; the server's env key is the fallback. */
export function resolveKey(request: Request) {
  const browserKey = request.headers.get("x-openrouter-key")?.trim();
  if (browserKey) return { key: browserKey, source: "browser" as const };
  const serverKey = process.env.OPENROUTER_API_KEY?.trim();
  if (serverKey) return { key: serverKey, source: "server" as const };
  return { key: null, source: "none" as const };
}
