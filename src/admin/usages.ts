import type { AnnonceRow } from "@/corpus/annonce-store";
import { referencesTo } from "@/corpus/references";
import type { Corpus } from "@/corpus/schema";
import type { Collection } from "@/corpus/store";
import { candidaturesPath } from "./sections";

/** Where the Backoffice lists each collection; an element is at `<list>/<id>`. */
export const listPaths: Record<Collection, string> = {
  skillCategories: "/admin/competences/categories",
  skills: "/admin/competences",
  experiences: "/admin/experiences",
  education: "/admin/formation",
  projects: "/admin/projets",
};

/**
 * Added to the list's address after a creation or a deletion, with the name of the
 * element: the list tells it in a toast (the element's page cannot, see `deleteEntry`).
 * `frozen`, without a value, on a CV's address once it is frozen (ticket 08); `known`,
 * without a value, on an Annonce opened because its link was already saved.
 */
export const doneParams = {
  created: "cree",
  deleted: "supprime",
  frozen: "fige",
  known: "deja-enregistree",
} as const;

/** An element that uses another one, with a link to it in the Backoffice. */
export type Usage = { label: string; href: string };

/** What keeps the element from being deleted: the elements that still use it. */
export function usagesOf(
  corpus: Corpus,
  collection: Collection,
  id: string,
): Usage[] {
  return referencesTo(corpus, collection, id).map((reference) => ({
    label: reference.label,
    href: `${listPaths[reference.collection]}/${reference.id}`,
  }));
}

/** The name of an element, as Alexandra reads it (its French title or label). */
export function elementLabel(
  corpus: Corpus,
  collection: Collection,
  id: string,
): string {
  const named: {
    id: string;
    label?: { fr: string };
    title?: { fr: string };
  }[] = corpus[collection];
  const entry = named.find((item) => item.id === id);
  return entry?.title?.fr ?? entry?.label?.fr ?? id;
}

/** What keeps an Annonce from being deleted: the CV written for it, its Candidature. */
export function annonceUsagesOf(
  annonce: Pick<AnnonceRow, "cvs" | "candidatureId">,
): Usage[] {
  return [
    ...(annonce.candidatureId !== undefined
      ? [
          {
            label: "Sa Candidature",
            href: `${candidaturesPath}/${annonce.candidatureId}`,
          },
        ]
      : []),
    ...annonce.cvs.map((cv) => ({
      label: cv.name,
      href: `/admin/cv/${cv.id}`,
    })),
  ];
}
