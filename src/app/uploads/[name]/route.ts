import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { imageTypes, uploadName, uploadsDir } from "@/corpus/images";

/**
 * Les images téléversées depuis le Backoffice. Leur nom est l'empreinte de leur contenu :
 * il ne change jamais pour un même fichier, d'où le cache d'un an.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/uploads/[name]">,
) {
  const { name } = await params;
  const match = uploadName.exec(name);
  const type = match?.[1] ? imageTypes[match[1]] : undefined;
  if (!type) return new Response("Image introuvable.", { status: 404 });
  try {
    const bytes = await readFile(
      /*turbopackIgnore: true*/ join(uploadsDir(), name),
    );
    return new Response(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        // Ouverte seule (un SVG du dépôt), l'image n'exécute rien.
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch {
    return new Response("Image introuvable.", { status: 404 });
  }
}
