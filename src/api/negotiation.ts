export const formats = {
  json: "application/json",
  yaml: "application/yaml",
} as const;

export type Format = keyof typeof formats;

type MediaRange = { type: string; q: number };

function parseAccept(accept: string): MediaRange[] {
  return accept
    .split(",")
    .map((part) => {
      const [type = "", ...params] = part.split(";").map((s) => s.trim());
      const q = params.find((p) => p.startsWith("q="));
      return { type: type.toLowerCase(), q: q ? Number(q.slice(2)) : 1 };
    })
    .filter((range) => range.type !== "" && range.q > 0)
    .sort((a, b) => b.q - a.q);
}

function formatFor(range: string): Format | null {
  if (range === "*/*" || range === "application/*") return "json";
  for (const [format, mediaType] of Object.entries(formats)) {
    if (range === mediaType) return format as Format;
  }
  return null;
}

/**
 * Choisit le format de réponse d'après l'en-tête `Accept`.
 * JSON par défaut ; `null` si aucun format demandé n'est servi (406).
 */
export function negotiate(accept: string | null): Format | null {
  if (!accept?.trim()) return "json";
  for (const range of parseAccept(accept)) {
    const format = formatFor(range.type);
    if (format) return format;
  }
  return null;
}
