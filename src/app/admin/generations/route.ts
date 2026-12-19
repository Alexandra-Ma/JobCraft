import { generationStates } from "@/admin/generation-states";
import { hasValidSession } from "@/admin/session";

/**
 * Where every generation stands, as JSON: the fallback when the live stream does not
 * get through (a proxy that holds the messages back, ADR 0005).
 */
export async function GET() {
  if (!(await hasValidSession())) {
    return Response.json({ error: "Session expirée." }, { status: 401 });
  }
  return Response.json(generationStates(), {
    headers: { "Cache-Control": "no-store" },
  });
}
