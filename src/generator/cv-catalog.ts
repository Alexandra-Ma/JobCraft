import type { Corpus } from "@/corpus/schema";
import type {
  Bullet,
  EducationItem,
  ExperienceItem,
  GeneratedCv,
  LanguageItem,
  SkillItem,
} from "./cv";

type Experience = Corpus["experiences"][number];
type Education = Corpus["education"][number];

/**
 * An Experience as a CV holds it: employer, place and dates from the Corpus. Without
 * bullets it is an Expérience mentionnée (ADR 0016).
 */
export function experienceItem(
  experience: Experience,
  title: string = experience.title.fr,
  bullets: Bullet[] = [],
): ExperienceItem {
  return {
    experienceId: experience.id,
    title,
    employer: experience.employer.name,
    location: experience.employer.location,
    start: experience.period.start,
    ...(experience.period.end ? { end: experience.period.end } : {}),
    bullets,
  };
}

/** The missions then the achievements of an Experience, as they are, each citing its Fait. */
export function corpusBullets(experience: Experience): Bullet[] {
  const at = `experiences/${experience.id}`;
  return [
    ...experience.missions.map((mission, index) => ({
      text: mission.fr,
      facts: [`${at}/missions/${index}`],
    })),
    ...(experience.achievements ?? []).map((achievement, index) => ({
      text: achievement.fr,
      facts: [`${at}/achievements/${index}`],
    })),
  ];
}

export function educationItem(entry: Education): EducationItem {
  return {
    educationId: entry.id,
    title: entry.title.fr,
    school: entry.school.name,
    location: entry.school.location,
    year: entry.year,
  };
}

/** The most recent first; at the same start, the one still going on first. */
export function byRecency(
  a: { start: string; end?: string },
  b: { start: string; end?: string },
): number {
  if (a.start !== b.start) return a.start < b.start ? 1 : -1;
  if (a.end === b.end) return 0;
  if (a.end === undefined) return -1;
  if (b.end === undefined) return 1;
  return a.end < b.end ? 1 : -1;
}

/**
 * All the Corpus can put in a CV, in the shape a CV holds it: what the review offers
 * to add (private content included: a CV généré reads the complete Corpus).
 */
export type CvCatalog = {
  /** The most recent first, each with its bullets of the Corpus. */
  experiences: ExperienceItem[];
  /** Know-how and business Skills, with the name of their Catégorie. */
  skills: (SkillItem & { category: string })[];
  languages: LanguageItem[];
  /** The most recent first. */
  education: EducationItem[];
};

export function cvCatalog(corpus: Corpus): CvCatalog {
  const categories = new Map(
    corpus.skillCategories.map((category) => [category.id, category]),
  );
  const isLanguage = (skill: Corpus["skills"][number]) =>
    categories.get(skill.category)?.nature === "languages";
  return {
    experiences: corpus.experiences
      .map((experience) =>
        experienceItem(experience, undefined, corpusBullets(experience)),
      )
      .sort(byRecency),
    skills: corpus.skills
      .filter((skill) => !isLanguage(skill))
      .map((skill) => ({
        skillId: skill.id,
        label: skill.label.fr,
        category: categories.get(skill.category)?.label.fr ?? skill.category,
      })),
    languages: corpus.skills.filter(isLanguage).map((skill) => ({
      skillId: skill.id,
      label: skill.label.fr,
      ...(skill.level ? { level: skill.level } : {}),
    })),
    education: corpus.education
      .map(educationItem)
      .sort((a, b) => b.year - a.year),
  };
}

/** Nothing to add: a review without the Corpus at hand. */
export const emptyCatalog: CvCatalog = {
  experiences: [],
  skills: [],
  languages: [],
  education: [],
};

/**
 * What a review can hold: the elements of the saved CV as they were saved (their
 * wording, and facts the Corpus may have changed since), then all the Corpus offers
 * besides.
 */
export function reviewPool(saved: GeneratedCv, catalog: CvCatalog): CvCatalog {
  const pool: CvCatalog = {
    experiences: [],
    skills: [],
    languages: [],
    education: [],
  };
  for (const section of saved.sections) {
    switch (section.kind) {
      case "experience":
        pool.experiences.push(...section.items);
        break;
      case "skills":
        pool.skills.push(
          ...section.skills.map((skill) => ({
            ...skill,
            category:
              catalog.skills.find((other) => other.skillId === skill.skillId)
                ?.category ?? "Autres",
          })),
        );
        break;
      case "education":
        pool.education.push(...section.items);
        break;
      // "languages", the last kind.
      default:
        pool.languages.push(...section.languages);
    }
  }
  const missing = <Item>(
    held: Item[],
    offered: Item[],
    idOf: (item: Item) => string,
  ) => {
    const ids = new Set(held.map(idOf));
    return offered.filter((item) => !ids.has(idOf(item)));
  };
  return {
    experiences: [
      ...pool.experiences,
      ...missing(
        pool.experiences,
        catalog.experiences,
        (item) => item.experienceId,
      ),
    ].sort(byRecency),
    skills: [
      ...pool.skills,
      ...missing(pool.skills, catalog.skills, (item) => item.skillId),
    ],
    languages: [
      ...pool.languages,
      ...missing(pool.languages, catalog.languages, (item) => item.skillId),
    ],
    education: [
      ...pool.education,
      ...missing(pool.education, catalog.education, (item) => item.educationId),
    ].sort((a, b) => b.year - a.year),
  };
}

/** The Faits the bullets of the catalogue cite: their origin shows once added. */
export function catalogFacts(catalog: CvCatalog): string[] {
  return catalog.experiences.flatMap((experience) =>
    experience.bullets.flatMap((bullet) =>
      "facts" in bullet ? bullet.facts : [],
    ),
  );
}
