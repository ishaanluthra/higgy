import { listFreeModels } from "@/lib/llm";

export async function GET() {
  try {
    return Response.json({ models: await listFreeModels() });
  } catch (err) {
    return Response.json({ models: [], error: (err as Error).message }, { status: 502 });
  }
}
