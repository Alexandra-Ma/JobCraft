import {
  type Corpus,
  type SkillCategory,
  skillCategories,
} from "@/corpus/schema";

export type SkillChoice = {
  id: string;
  label: string;
  /** Never published: shown as such. */
  private: boolean;
  category: SkillCategory;
  /** Other names to find it by (synonyms, English label). */
  aliases: string[];
};

/**
 * Les Compétences qu'une Expérience ou un Projet peut citer, dans l'ordre du site :
 * par catégorie, puis dans l'ordre de leur catégorie ; les privées sont signalées.
 */
export function skillChoices(skills: Corpus["skills"]): SkillChoice[] {
  return skillCategories.flatMap((category) =>
    skills
      .filter((skill) => skill.category === category)
      .map((skill) => ({
        id: skill.id,
        label: skill.label.fr,
        private: skill.visibility === "prive",
        category,
        aliases: [skill.label.en, ...(skill.aliases ?? [])].filter(
          (alias): alias is string => Boolean(alias),
        ),
      })),
  );
}
