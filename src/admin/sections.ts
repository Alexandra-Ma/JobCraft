import type { Corpus } from "@/corpus/schema";

/** A Corpus section of the Backoffice, as listed in the navigation and on the home page. */
export type Section = {
  href: string;
  label: string;
  /** Number of elements, for the collections. */
  count?: number;
  /** The label outside the sidebar, where the parent is not beside it. */
  fullLabel?: string;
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

/** The CV entry of the navigation, on its own. */
export function cvSection(cvCount?: number): Section {
  return {
    href: cvPath,
    label: "CV",
    ...(cvCount === undefined ? {} : { count: cvCount }),
  };
}

/**
 * The Candidatures group of the navigation, with the number of Annonces still alive
 * (those the list shows first). The Liste and the Kanban will join it.
 */
export function candidatureSections(annonceCount?: number): Section[] {
  return [
    {
      href: annoncesPath,
      label: "Annonces",
      ...(annonceCount === undefined ? {} : { count: annonceCount }),
    },
  ];
}
