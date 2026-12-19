import { IMAGE_PROVIDERS } from "@/lib/image";
import { REQUEST_TIMEOUT_MS } from "@/config/models";
import { logProviderError } from "@/lib/llm";

/**
 * Cloudflare Workers AI image generation. The browser's own account id and
 * token win; the server's env values are the fallback. Returns base64.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { prompt?: string; seed?: number } | null;
  const prompt = body?.prompt?.trim();
  if (!prompt) return Response.json({ error: "Prompt is empty." }, { status: 400 });

  // Caller credentials are used as a pair or not at all; never mix a caller's
  // account id with the server's token.
  const callerAccount = request.headers.get("x-cf-account")?.trim();
  const callerToken = request.headers.get("x-cf-token")?.trim();
  if (Boolean(callerAccount) !== Boolean(callerToken)) {
    return Response.json({ error: "Set both the Cloudflare account ID and API token in Settings." }, { status: 400 });
  }
  const account = callerAccount || process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = callerToken || process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!account || !token) {
    return Response.json({ error: "Cloudflare account ID and API token are not set. Add them in Settings." }, { status: 400 });
  }
  if (!/^[a-f0-9]{32}$/i.test(account)) {
    return Response.json({ error: "Cloudflare account ID should be 32 hex characters." }, { status: 400 });
  }

  const model = IMAGE_PROVIDERS.cloudflare.model;
  const started = Date.now();
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      // The model's input schema rejects unknown fields; it takes no seed.
      body: JSON.stringify({ prompt: prompt.slice(0, 2048), steps: 6 }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      result?: { image?: string };
      errors?: { message?: string }[];
    };
    if (!res.ok || !json.result?.image) {
      const message = json.errors?.[0]?.message ?? `HTTP ${res.status}`;
      logProviderError("image", `HTTP ${res.status} ${JSON.stringify(json.errors ?? json).slice(0, 500)}`);
      return Response.json({ error: `Cloudflare: ${message}` }, { status: res.status === 429 ? 429 : 502 });
    }
    return Response.json({ image: json.result.image, mime: "image/jpeg", model, ms: Date.now() - started });
  } catch (err) {
    logProviderError("image", (err as Error).message);
    return Response.json({ error: `Cloudflare: ${(err as Error).message}` }, { status: 502 });
  }
}
