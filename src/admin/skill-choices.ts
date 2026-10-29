import type { Corpus, SkillCategoryNature } from "@/corpus/schema";

/** A Skill category, as the Backoffice forms offer it. */
export type CategoryChoice = {
  id: string;
  label: string;
  nature: SkillCategoryNature;
};

export type SkillChoice = {
  id: string;
  label: string;
  /** Never published: shown as such. */
  private: boolean;
  /** The identifier of its category. */
  category: string;
  /** Other names to find it by (synonyms, English label). */
  aliases: string[];
};

/** What a form needs to link Skills: the categories, then the Skills. */
export type SkillChoices = {
  categories: CategoryChoice[];
  skills: SkillChoice[];
};

/** The Skill categories of the Corpus, in their order. */
export function categoryChoices(corpus: Corpus): CategoryChoice[] {
  return corpus.skillCategories.map((category) => ({
    id: category.id,
    label: category.label.fr,
    nature: category.nature,
  }));
}

/**
 * Les Compétences qu'une Expérience ou un Projet peut citer, dans l'ordre du site :
 * par catégorie, puis dans l'ordre de leur catégorie ; les privées sont signalées.
 */
export function skillChoices(corpus: Corpus): SkillChoices {
  return {
    categories: categoryChoices(corpus),
    skills: corpus.skillCategories.flatMap((category) =>
      corpus.skills
        .filter((skill) => skill.category === category.id)
        .map((skill) => ({
          id: skill.id,
          label: skill.label.fr,
          private: skill.visibility === "prive",
          category: category.id,
          aliases: [skill.label.en, ...(skill.aliases ?? [])].filter(
            (alias): alias is string => Boolean(alias),
          ),
        })),
    ),
  };
}
