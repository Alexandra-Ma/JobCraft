import type { Corpus } from "@/corpus/schema";

export type SkillChoice = { id: string; label: string };

/** Les Compétences qu'une Expérience ou un Projet peut citer, par ordre alphabétique ; les privées sont signalées. */
export function skillChoices(skills: Corpus["skills"]): SkillChoice[] {
  return skills
    .map((skill) => ({
      id: skill.id,
      label:
        skill.visibility === "prive"
          ? `${skill.label.fr} (privée)`
          : skill.label.fr,
    }))
    .toSorted((a, b) => a.label.localeCompare(b.label, "fr"));
}
