/** Deux lettres pour représenter un nom en attendant son logo : « Gestion immobilière » → « GI ». */
export function monogram(label: string): string {
  const letters = label.replace(/[^\p{L}\p{N} ]/gu, "").trim();
  const words = letters.split(/\s+/);
  return (
    words.length > 1 ? `${words[0]?.[0]}${words[1]?.[0]}` : letters.slice(0, 2)
  ).toUpperCase();
}
