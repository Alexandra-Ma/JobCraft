import type { Corpus } from "./schema.ts";
import type { Collection } from "./store.ts";

/**
 * Les éléments qui citent l'élément `id` de la collection, pour expliquer pourquoi il ne
 * peut pas être supprimé : une Compétence est citée par des Expériences et des Projets,
 * une Expérience par les Projets dont elle est le cadre.
 */
export function referencesTo(
  corpus: Corpus,
  collection: Collection,
  id: string,
): string[] {
  switch (collection) {
    case "skills":
      return [
        ...corpus.experiences
          .filter((experience) => experience.skills.includes(id))
          .map((experience) => `Expérience « ${experience.title.fr} »`),
        ...corpus.projects
          .filter((project) => project.skills.includes(id))
          .map((project) => `Projet « ${project.title.fr} »`),
      ];
    case "experiences":
      return corpus.projects
        .filter(
          (project) =>
            "experience" in project.setting &&
            project.setting.experience === id,
        )
        .map((project) => `Projet « ${project.title.fr} »`);
    default:
      return [];
  }
}
