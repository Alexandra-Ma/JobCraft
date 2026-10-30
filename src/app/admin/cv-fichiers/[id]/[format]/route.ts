import { hasValidSession } from "@/admin/session";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { cvFileName } from "@/generator/cv-layout";
import { profilePhoto } from "@/generator/cv-photo";
import { renderDocx } from "@/generator/render-docx";
import { renderPdf } from "@/generator/render-pdf";

const types = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

const isFormat = (value: string): value is keyof typeof types => value in types;

/**
 * A CV as a file, PDF or DOCX, rendered by code from its saved content (ticket 07).
 * Downloaded under the candidate's name; `?apercu` shows the PDF in the page instead.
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
  if (!cv?.content || !isFormat(format)) {
    return new Response("Ce CV n'existe pas, ou n'est pas encore rédigé.", {
      status: 404,
    });
  }
  const photo = cv.content.photo
    ? await profilePhoto(corpusStore().readComplete())
    : undefined;
  const file =
    format === "pdf"
      ? await renderPdf(cv.content, photo)
      : await renderDocx(cv.content, photo);
  const inline =
    format === "pdf" && new URL(request.url).searchParams.has("apercu");
  const name = cvFileName(cv.content, format);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": types[format],
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
