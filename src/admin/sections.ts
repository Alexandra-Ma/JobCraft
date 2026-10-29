import type { Corpus } from "@/corpus/schema";

/** A Corpus section of the Backoffice, as listed in the navigation and on the home page. */
export type Section = {
  href: string;
  label: string;
  /** Number of elements, for the collections. */
  count?: number;
};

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
    },
    {
      href: "/admin/formation",
      label: "Formation",
      count: corpus.education.length,
    },
    { href: "/admin/projets", label: "Projets", count: corpus.projects.length },
  ];
}
