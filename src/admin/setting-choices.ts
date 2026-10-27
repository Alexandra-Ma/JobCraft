import type { Corpus } from "@/corpus/schema";

/** Les Expériences qui peuvent servir de cadre à un Projet, de la plus récente à la plus ancienne. */
export function settingChoices(experiences: Corpus["experiences"]) {
  return experiences
    .toSorted((a, b) => b.period.start.localeCompare(a.period.start))
    .map((experience) => ({
      id: experience.id,
      label: `${experience.title.fr} — ${experience.employer.name}${
        experience.visibility === "prive" ? " (privée)" : ""
      }`,
    }));
}
