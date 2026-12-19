import { getKeyInfo, resolveKey } from "@/lib/llm";
import type { KeyInfo } from "@/lib/types";

/** Reports key status and spend. Never returns the key itself. */
export async function GET(request: Request) {
  const { key, source } = resolveKey(request);
  if (!key) return Response.json({ source } satisfies KeyInfo);
  // The server key's spend is the host's business, not every visitor's.
  if (source === "server") return Response.json({ source } satisfies KeyInfo);
  try {
    return Response.json({ source, ...(await getKeyInfo(key)) } satisfies KeyInfo);
  } catch (err) {
    return Response.json({ source, error: (err as Error).message } satisfies KeyInfo);
  }
}
