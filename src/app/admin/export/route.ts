import { hasValidSession } from "@/admin/session";
import { parisDay } from "@/corpus/backup";
import { corpusStore } from "@/corpus/store";

/** Downloads the complete Corpus, public and private, as `corpus-YYYY-MM-DD.json`. */
export async function GET() {
  if (!(await hasValidSession())) {
    return Response.json(
      { error: "Session expirée : reconnectez-vous." },
      { status: 401 },
    );
  }
  const corpus = corpusStore().readComplete();
  return new Response(JSON.stringify(corpus, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="corpus-${parisDay(new Date())}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
