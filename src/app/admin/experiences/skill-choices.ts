import type { SkillChoice } from "@/components/admin/experience-form";
import type { Corpus } from "@/corpus/schema";

/** Les Compétences qu'une Expérience peut citer, par ordre alphabétique ; les privées sont signalées. */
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
