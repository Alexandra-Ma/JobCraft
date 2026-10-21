import type { Lang } from "@/api/lang";

type Label = Record<Lang, string>;

/** Les entrées du menu Portfolio, dans l'ordre de lecture d'un portfolio. */
export const portfolioMenu: { path: string; label: Label }[] = [
  { path: "/profile", label: { fr: "À propos", en: "About" } },
  { path: "/projects", label: { fr: "Projets", en: "Projects" } },
  { path: "/experiences", label: { fr: "Parcours", en: "Experience" } },
  { path: "/skills", label: { fr: "Compétences", en: "Skills" } },
  { path: "/education", label: { fr: "Formation", en: "Education" } },
  { path: "/contact", label: { fr: "Contact", en: "Contact" } },
];

/** Une Route de détail active l'entrée du menu qui la liste (sa vue a son propre lien de retour). */
const parents: Record<string, string> = {
  "/projects/{id}": "/projects",
  "/experiences/{id}": "/experiences",
  "/skills/{id}": "/skills",
};

/** L'entrée du menu active pour une Route : elle-même, ou celle qui la liste. */
export function activeMenuPath(route: string): string | undefined {
  if (portfolioMenu.some((entry) => entry.path === route)) return route;
  return parents[route];
}
