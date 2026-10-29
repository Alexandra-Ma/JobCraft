import type { Corpus } from "./schema.ts";
import type { Collection } from "./store.ts";

/**
 * Les éléments qui citent l'élément `id` de la collection, pour expliquer pourquoi il ne
 * peut pas être supprimé : une Catégorie de Compétences par ses Compétences, une
 * Compétence par des Expériences et des Projets, une Expérience par les Projets dont
 * elle est le cadre.
 */
export function referencesTo(
  corpus: Corpus,
  collection: Collection,
  id: string,
): Reference[] {
  const experience = ({ id, title }: Corpus["experiences"][number]) => ({
    collection: "experiences" as const,
    id,
    label: `Expérience « ${title.fr} »`,
  });
  const project = ({ id, title }: Corpus["projects"][number]) => ({
    collection: "projects" as const,
    id,
    label: `Projet « ${title.fr} »`,
  });
  switch (collection) {
    case "skillCategories":
      return corpus.skills
        .filter((skill) => skill.category === id)
        .map((skill) => ({
          collection: "skills" as const,
          id: skill.id,
          label: `Compétence « ${skill.label.fr} »`,
        }));
    case "skills":
      return [
        ...corpus.experiences
          .filter((entry) => entry.skills.includes(id))
          .map(experience),
        ...corpus.projects
          .filter((entry) => entry.skills.includes(id))
          .map(project),
      ];
    case "experiences":
      return corpus.projects
        .filter(
          (entry) =>
            "experience" in entry.setting && entry.setting.experience === id,
        )
        .map(project);
    default:
      return [];
  }
}

/** An element that cites another one, with what is needed to link to it. */
export type Reference = {
  collection: "skills" | "experiences" | "projects";
  id: string;
  label: string;
};
