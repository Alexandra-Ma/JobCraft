import { type ImportResult, importCv } from "@/admin/cv-import";
import { hasValidSession } from "@/admin/session";
import { cvsDir } from "@/corpus/cv-files";
import { cvStore } from "@/corpus/cv-store";

/**
 * Drops a CV made elsewhere (ticket 09): its name (`name`) and its PDF (`file`). A
 * route rather than a Server Action: the body of a Server Action is limited to 1 Mo.
 */
export async function POST(request: Request) {
  if (!(await hasValidSession())) {
    return Response.json(
      { errors: { "": "Session expirée : reconnectez-vous." } },
      { status: 401 },
    );
  }
  const form = await request.formData();
  const name = form.get("name");
  const file = form.get("file");
  let result: ImportResult;
  try {
    result = importCv(
      cvStore(),
      cvsDir(),
      typeof name === "string" ? name : "",
      file instanceof File && file.size > 0
        ? new Uint8Array(await file.arrayBuffer())
        : undefined,
    );
  } catch (error) {
    console.error(error);
    return Response.json(
      { errors: { "": "Le fichier n'a pas pu être enregistré : réessayez." } },
      { status: 500 },
    );
  }
  return Response.json(result, { status: "errors" in result ? 400 : 201 });
}
