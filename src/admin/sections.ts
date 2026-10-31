import type { Corpus } from "@/corpus/schema";

/** A Corpus section of the Backoffice, as listed in the navigation and on the home page. */
export type Section = {
  href: string;
  label: string;
  /** Number of elements, for the collections. */
  count?: number;
  /** The label outside the sidebar, where the parent is not beside it. */
  fullLabel?: string;
  /** Said after the label to screen readers only: « Liste » des Candidatures. */
  spokenContext?: string;
  /** Sub-entries, always shown below the section in the sidebar. */
  children?: Section[];
};

/** The entry of `hrefs` the page belongs to: the longest one it is within. */
export function currentHref(pathname: string, hrefs: string[]) {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .toSorted((a, b) => b.length - a.length)[0];
}

export const corpusPath = "/admin/corpus";

export function corpusSections(corpus: Corpus): Section[] {
  return [
    { href: "/admin/profil-et-contact", label: "Profil et Contact" },
    {
      href: "/admin/experiences",
      label: "Expériences",
      count: corpus.experiences.length,
    },
    {
      href: "/admin/competences",
      label: "Compétences",
      count: corpus.skills.length,
      children: [
        {
          href: "/admin/competences",
          label: "Liste",
          count: corpus.skills.length,
        },
        {
          href: "/admin/competences/categories",
          label: "Catégories",
          fullLabel: "Catégories de Compétences",
          count: corpus.skillCategories.length,
        },
      ],
    },
    {
      href: "/admin/formation",
      label: "Formation",
      count: corpus.education.length,
    },
    { href: "/admin/projets", label: "Projets", count: corpus.projects.length },
  ];
}

/** Where the CV generated are listed, and where a new one starts. */
export const cvPath = "/admin/cv";
export const newCvPath = "/admin/cv/nouveau";

/** Where the Annonces are listed (ADR 0009), and where a new one is added. */
export const annoncesPath = "/admin/annonces";
export const newAnnoncePath = "/admin/annonces/nouvelle";

/** The address parameter that chooses a tag of a list on arrival: `?badge=à traiter`. */
export const listTagParam = "badge";

/** The Annonces to be dealt with: the list, filtered on arrival. */
export const annoncesToDealWithPath = `${annoncesPath}?${listTagParam}=${encodeURIComponent("à traiter")}`;

/** Where the Candidatures are listed; one is at `<list>/<id>`. */
export const candidaturesPath = "/admin/candidatures";
export const newCandidaturePath = "/admin/candidatures/nouvelle";

/** The CV entry of the navigation, on its own. */
export function cvSection(cvCount?: number): Section {
  return {
    href: cvPath,
    label: "CV",
    ...(cvCount === undefined ? {} : { count: cvCount }),
  };
}

/**
 * The Candidatures group of the navigation: the Liste of the Candidatures, and the
 * Annonces with the number still alive (those their list shows first). The Kanban
 * will join it.
 */
export function candidatureSections(
  annonceCount?: number,
  candidatureCount?: number,
): Section[] {
  return [
    {
      href: candidaturesPath,
      label: "Liste",
      fullLabel: "Candidatures",
      // Not mistaken for the Liste of the Compétences.
      spokenContext: "des Candidatures",
      ...(candidatureCount === undefined ? {} : { count: candidatureCount }),
    },
    {
      href: annoncesPath,
      label: "Annonces",
      ...(annonceCount === undefined ? {} : { count: annonceCount }),
    },
  ];
}
