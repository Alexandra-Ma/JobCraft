import { hasValidSession } from "@/admin/session";
import { storeUpload, uploadsDir } from "@/corpus/images";

/**
 * Téléverse une image (champ `file`) et renvoie son chemin public, `{ src }`, ou `{ error }`.
 * Une route plutôt qu'une Server Action : le corps d'une Server Action est limité à 1 Mo.
 */
export async function POST(request: Request) {
  if (!(await hasValidSession())) {
    return Response.json(
      { error: "Session expirée : reconnectez-vous." },
      { status: 401 },
    );
  }
  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Aucun fichier reçu." }, { status: 400 });
  }
  const result = storeUpload(
    new Uint8Array(await file.arrayBuffer()),
    uploadsDir(),
  );
  return Response.json(result, { status: "error" in result ? 400 : 200 });
}
