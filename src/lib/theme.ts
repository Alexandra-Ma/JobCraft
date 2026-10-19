export type Theme = "light" | "dark";

export const themeStorageKey = "cv:theme";

/**
 * Script exécuté avant le premier rendu : pose `data-theme` sur <html>
 * d'après le choix mémorisé, sinon d'après le thème du système, pour éviter un flash.
 */
export const themeScript = `(() => {
  let stored = null;
  try { stored = localStorage.getItem("${themeStorageKey}"); } catch {}
  const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = stored === "dark" || stored === "light" ? stored : system;
})();`;

export function readStoredTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(themeStorageKey);
    return stored === "dark" || stored === "light" ? stored : null;
  } catch {
    return null;
  }
}

export function applyTheme(theme: Theme, remember: boolean) {
  document.documentElement.dataset.theme = theme;
  if (!remember) return;
  try {
    localStorage.setItem(themeStorageKey, theme);
  } catch {
    // Stockage indisponible (navigation privée…) : le choix vaut pour la session.
  }
}
