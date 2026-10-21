export const habillages = ["portfolio", "api"] as const;
export type Habillage = (typeof habillages)[number];

export const habillageStorageKey = "cv:habillage";
const urlKey = "habillage";

export function parseHabillage(
  value: string | null | undefined,
): Habillage | null {
  const normalized = value?.toLowerCase();
  return habillages.find((habillage) => habillage === normalized) ?? null;
}

/** L'Habillage imposé par un lien partagé (`?habillage=portfolio`), qui n'est jamais mémorisé. */
export function habillageFromUrl(search: string): Habillage | null {
  return parseHabillage(new URLSearchParams(search).get(urlKey));
}

/**
 * Script exécuté avant le premier rendu : pose `data-habillage` sur <html> d'après l'URL,
 * sinon d'après le choix mémorisé. Sans l'un ni l'autre, l'attribut reste absent.
 */
export const habillageScript = `(() => {
  const valid = ${JSON.stringify(habillages)};
  const fromUrl = new URLSearchParams(location.search).get("${urlKey}")?.toLowerCase();
  let stored = null;
  try { stored = localStorage.getItem("${habillageStorageKey}"); } catch {}
  const habillage = valid.includes(fromUrl) ? fromUrl : valid.includes(stored) ? stored : null;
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
