import { enhancePrompt, logProviderError, ProviderError, resolveKey } from "@/lib/llm";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { idea?: string; model?: string } | null;
  const idea = body?.idea?.trim();
  if (!idea) return Response.json({ error: "Write an idea first." }, { status: 400 });
  if (idea.length > 2000) return Response.json({ error: "Idea is too long (2000 characters max)." }, { status: 400 });

  const { key, source } = resolveKey(request);
  try {
    const { result, attempts } = await enhancePrompt(idea, body?.model ?? "auto", key);
    if (attempts.length) logProviderError("enhance (recovered)", attempts.join(" | "));
    return Response.json({ ...result, keySource: source, attempts });
  } catch (err) {
    logProviderError("enhance", (err as Error).message);
    const status = err instanceof ProviderError ? (err.status === 400 ? 400 : 502) : 500;
    return Response.json({ error: (err as Error).message }, { status });
  }
}
