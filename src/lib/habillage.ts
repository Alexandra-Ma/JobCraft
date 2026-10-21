export const habillages = ["portfolio", "api"] as const;
export type Habillage = (typeof habillages)[number];

export const habillageStorageKey = "cv:habillage";
/** « Passer » l'écran de choix vaut pour la session : le Portfolio, sans rien mémoriser. */
export const choiceSkippedKey = "cv:habillage-passe";
/** Le paramètre d'URL d'un lien qui impose l'Habillage (`?habillage=portfolio`). */
export const habillageUrlKey = "habillage";

export function parseHabillage(
  value: string | null | undefined,
): Habillage | null {
  const normalized = value?.toLowerCase();
  return habillages.find((habillage) => habillage === normalized) ?? null;
}

/** L'Habillage imposé par un lien partagé (`?habillage=portfolio`), qui n'est jamais mémorisé. */
export function habillageFromUrl(search: string): Habillage | null {
  return parseHabillage(new URLSearchParams(search).get(habillageUrlKey));
}

/**
 * Script exécuté avant le premier rendu : pose `data-habillage` sur <html> d'après l'URL,
 * sinon d'après le choix mémorisé, sinon Portfolio si l'écran de choix a été passé dans la session.
 * Sans aucun des trois, l'attribut reste absent : l'écran de choix s'affichera.
 */
export const habillageScript = `(() => {
  const valid = ${JSON.stringify(habillages)};
  const fromUrl = new URLSearchParams(location.search).get("${habillageUrlKey}")?.toLowerCase();
  let stored = null;
  let skipped = false;
  try { stored = localStorage.getItem("${habillageStorageKey}"); } catch {}
  try { skipped = sessionStorage.getItem("${choiceSkippedKey}") === "1"; } catch {}
  const habillage = valid.includes(fromUrl) ? fromUrl : valid.includes(stored) ? stored : skipped ? "portfolio" : null;
  if (habillage) document.documentElement.dataset.habillage = habillage;
})();`;

export function readStoredHabillage(): Habillage | null {
  try {
    return parseHabillage(localStorage.getItem(habillageStorageKey));
  } catch {
    return null;
  }
}

export function storeHabillage(habillage: Habillage) {
  try {
    localStorage.setItem(habillageStorageKey, habillage);
  } catch {
    // Stockage indisponible : le choix vaut pour la page courante.
  }
}
