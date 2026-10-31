import { hasValidSession } from "@/admin/session";
import { csvTemplate } from "@/corpus/candidature-import";

/** The CSV template to fill, `modele-candidatures.csv`: its headings only. */
export async function GET() {
  if (!(await hasValidSession())) {
    return Response.json(
      { error: "Session expirée : reconnectez-vous." },
      { status: 401 },
    );
  }
  // A BOM: Excel then reads the accents of the headings as UTF-8.
  return new Response(`﻿${csvTemplate()}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="modele-candidatures.csv"',
      "Cache-Control": "no-store",
    },
  });
}
