import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";

/** Taille maximale d'une image téléversée. */
export const maxUploadBytes = 5 * 1024 * 1024;

/** Les images téléversées sont servies sous ce chemin (`/uploads/<nom>`). */
export const uploadsPath = "/uploads";

/** Nom d'un fichier téléversé : l'empreinte de son contenu, puis son extension. */
export const uploadName = /^[a-f0-9]{32}\.(png|jpg|webp|gif|svg)$/;

export const imageTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};

/**
 * Le dossier des images téléversées : `UPLOADS_DIR`, sinon `uploads/` à côté de la base
 * (`~/data/cv/uploads/` en production), hors du dossier du site.
 */
export function uploadsDir(): string {
  if (process.env.UPLOADS_DIR) return process.env.UPLOADS_DIR;
  const database = process.env.DATABASE_PATH;
  if (!database || database === ":memory:") {
    throw new Error("UPLOADS_DIR n'est pas défini (ni DATABASE_PATH).");
  }
  return join(dirname(database), "uploads");
}

/** Le type d'une image d'après ses premiers octets, quoi qu'en dise le navigateur. */
function detectExtension(bytes: Uint8Array): string | undefined {
  const starts = (...signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "png";
  if (starts(0xff, 0xd8, 0xff)) return "jpg";
  if (starts(0x47, 0x49, 0x46, 0x38)) return "gif";
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return undefined;
}

/** Écrit le fichier sous un nom tiré de son contenu : le même fichier n'est stocké qu'une fois. */
function writeUpload(
  bytes: Uint8Array,
  extension: string,
  dir: string,
): string {
  const name = `${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}.${extension}`;
  // Dossier hors du site, connu seulement à l'exécution : rien à tracer au build.
  mkdirSync(/*turbopackIgnore: true*/ dir, { recursive: true });
  const file = join(/*turbopackIgnore: true*/ dir, name);
  if (!existsSync(/*turbopackIgnore: true*/ file)) {
    writeFileSync(/*turbopackIgnore: true*/ file, bytes);
  }
  return `${uploadsPath}/${name}`;
}

/**
 * Enregistre une image téléversée et renvoie son chemin public. Seuls PNG, JPEG, WebP
 * et GIF sont acceptés : pas de SVG, qui peut contenir du script.
 */
export function storeUpload(
  bytes: Uint8Array,
  dir: string,
): { src: string } | { error: string } {
  if (bytes.byteLength > maxUploadBytes) {
    return { error: "Image trop lourde : 5 Mo au maximum." };
  }
  const extension = detectExtension(bytes);
  if (!extension) {
    return { error: "Format non pris en charge : PNG, JPEG, WebP ou GIF." };
  }
  return { src: writeUpload(bytes, extension, dir) };
}

/**
 * Copie dans le dossier d'uploads les images du Corpus encore servies depuis le dépôt
 * (`/images/…` sous `public/`) et réécrit leurs chemins. Sert au seed et à la migration
 * de la base de production ; ces images viennent du dépôt, le SVG y est donc admis.
 */
export function importPublicImages<Value>(
  value: Value,
  publicDir: string,
  dir: string,
): Value {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    return Object.fromEntries(
      Object.entries(node).map(([key, item]) => {
        if (
          key === "src" &&
          typeof item === "string" &&
          item.startsWith("/images/")
        ) {
          const bytes = readFileSync(
            /*turbopackIgnore: true*/ join(publicDir, item),
          );
          return [
            key,
            writeUpload(
              bytes,
              extname(item).slice(1).replace("jpeg", "jpg"),
              dir,
            ),
          ];
        }
        return [key, walk(item)];
      }),
    );
  };
  return walk(value) as Value;
}

/** Le fichier d'une image du Corpus sur le disque, qu'elle soit téléversée ou dans `public/`. */
export function imageFile(src: string): string {
  return src.startsWith(`${uploadsPath}/`)
    ? join(uploadsDir(), src.slice(uploadsPath.length + 1))
    : join(process.cwd(), "public", src);
}
