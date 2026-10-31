import { hasValidSession } from "@/admin/session";
import { parisDay } from "@/corpus/backup";
import { dumpGenerator } from "@/corpus/generator-backup";
import { corpusStore } from "@/corpus/store";

/**
 * Downloads the complete Corpus, public and private, and what the CV generator holds
 * (Plateformes, Annonces, Cibles, CV, Journal), as `corpus-YYYY-MM-DD.json`.
 */
export async function GET() {
  if (!(await hasValidSession())) {
    return Response.json(
      { error: "Session expirée : reconnectez-vous." },
      { status: 401 },
    );
  }
  const store = corpusStore();
  const exported = {
    ...store.readComplete(),
    generator: dumpGenerator(store.connection()),
  };
  return new Response(JSON.stringify(exported, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="corpus-${parisDay(new Date())}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
