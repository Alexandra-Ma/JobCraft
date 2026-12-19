import { hasValidSession } from "@/admin/session";
import {
  type CandidatureRow,
  candidatureStore,
} from "@/corpus/candidature-store";
import { cvsDir, readCvFile } from "@/corpus/cv-files";
import { type CvRow, cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { cvFileName, fileNameOf } from "@/generator/cv-layout";
import { renderCv } from "@/generator/freeze";

const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const isFormat = (value: string): value is keyof typeof types => value in types;

/**
 * The company a file is named after: the one the Candidature it is downloaded from goes
 * to, even with a CV written for another; otherwise the one of the CV's own Annonce or
 * Cible. A Candidature that does not hold this CV names nothing.
 */
function companyOf(cv: CvRow, candidature: CandidatureRow | undefined) {
  if (candidature) {
    return candidature.cv?.id === cv.id ? candidature.recipient : undefined;
  }
  if (!cv.source) return undefined;
  return cv.source.kind === "annonce"
    ? cv.source.annonce.company
    : cv.source.cible.company;
}

/**
 * A CV as a file, PDF or DOCX: a draft's rendered by code from its saved content
 * (ticket 07), a frozen CV's as it was saved when frozen (ticket 08), a CV importé's
 * PDF as it was dropped (ticket 09): the stable link.
 * Downloaded under the candidate's name and the company's (`?candidature=<id>` when it
 * is downloaded from a Candidature); `?apercu` shows the PDF in the page instead.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/admin/cv-fichiers/[id]/[format]">,
) {
  if (!(await hasValidSession())) {
    return new Response("Session expirée.", { status: 401 });
  }
  const { id, format } = await params;
  const cv = /^\d+$/.test(id) ? cvStore().get(Number(id)) : undefined;
  if (!cv || !isFormat(format)) {
    return new Response("Ce CV n'existe pas, ou n'est pas encore rédigé.", {
      status: 404,
    });
  }
  let file: Buffer;
  if (cv.files) {
    const saved = cv.files[format];
    // A CV importé is a PDF only.
    if (!saved) {
      return new Response("Ce CV n'existe qu'en PDF.", { status: 404 });
    }
    try {
      file = readCvFile(cvsDir(), saved);
    } catch (error) {
      console.error(error);
      return new Response(
        "Le fichier enregistré de ce CV est introuvable : restaurez une sauvegarde.",
        { status: 500 },
      );
    }
  } else if (cv.content) {
    file = await renderCv(cv.content, format, corpusStore().readComplete());
  } else {
    return new Response("Ce CV n'est pas encore rédigé.", { status: 404 });
  }
  const query = new URL(request.url).searchParams;
  const inline = format === "pdf" && query.has("apercu");
  const from = query.get("candidature");
  const company = companyOf(
    cv,
    from === null
      ? undefined
      : /^\d+$/.test(from)
        ? candidatureStore().get(Number(from))
        : undefined,
  );
  const name = cv.content
    ? cvFileName(cv.content, format, company)
    : fileNameOf(corpusStore().readComplete().profile.name, format, company);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": types[format],
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
