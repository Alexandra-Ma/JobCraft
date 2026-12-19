import { renderLetterOf } from "@/admin/letter-file";
import { hasValidSession } from "@/admin/session";
import { candidatureStore } from "@/corpus/candidature-store";
import { coverTextStore } from "@/corpus/cover-text-store";
import { cvsDir, readCvFile } from "@/corpus/cv-files";
import { corpusStore } from "@/corpus/store";
import { letterFileName } from "@/generator/letter-layout";
import { passages } from "@/generator/passages";

/**
 * The Lettre de motivation of a Candidature as a PDF, for the Backoffice only: rendered
 * by code from its saved text while the Candidature is to send, the file kept as it was
 * sent afterwards. Refused while a Passage à compléter is left in it. Downloaded as
 * « Prenom_Nom_Lettre_Entreprise.pdf »; `?apercu` shows it in the page instead.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/admin/lettre-fichiers/[id]">,
) {
  if (!(await hasValidSession())) {
    return new Response("Session expirée.", { status: 401 });
  }
  const { id } = await params;
  const candidature = /^\d+$/.test(id)
    ? candidatureStore().get(Number(id))
    : undefined;
  const letter = candidature
    ? coverTextStore().get(candidature.id, "letter")
    : undefined;
  if (!candidature || !letter || letter.text === "") {
    return new Response("Cette Candidature n'a pas de lettre rédigée.", {
      status: 404,
    });
  }
  if (passages(letter.text).length > 0) {
    return new Response(
      "Il reste un Passage à compléter dans la lettre enregistrée : complétez-le, enregistrez, puis téléchargez.",
      { status: 409 },
    );
  }
  let file: Buffer | undefined;
  if (letter.file) {
    try {
      file = readCvFile(cvsDir(), letter.file);
    } catch (error) {
      console.error(error);
      return new Response(
        "Le fichier enregistré de cette lettre est introuvable : restaurez une sauvegarde.",
        { status: 500 },
      );
    }
  } else {
    file = await renderLetterOf(candidature.id, letter.text);
  }
  if (!file) {
    return new Response("Une Transmission n'a pas de lettre.", { status: 404 });
  }
  const inline = new URL(request.url).searchParams.has("apercu");
  const name = letterFileName(
    corpusStore().readComplete().profile.name,
    candidature.recipient,
  );
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
