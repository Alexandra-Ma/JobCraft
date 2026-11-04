import type { Corpus, Visibility } from "@/corpus/schema";
import { domainLabels, natureLabels, statusLabels } from "./labels";

/** An element the home page points to, with a link to fix it. */
export type Attention = {
  id: string;
  label: string;
  href: string;
  private: boolean;
};

/** The badges of an element in its table: private, provisional, featured. */
export function badgesOf({
  visibility,
  draft,
  featured,
}: {
  visibility: Visibility;
  draft?: true;
  featured?: true;
}): string[] {
  return [
    visibility === "prive" ? "privé" : "",
    draft ? "provisoire" : "",
    featured ? "phare" : "",
  ].filter(Boolean);
}

/** An Education in the table of the Backoffice (2026-11-04). */
export type EducationRow = {
  id: string;
  title: string;
  titleEn: string;
  school: string;
  year: number;
  tags: string[];
};

/** Every Education, in the order of the Corpus: the table sorts it by year. */
export function educationRows(corpus: Corpus): EducationRow[] {
  return corpus.education.map((entry) => ({
    id: entry.id,
    title: entry.title.fr,
    titleEn: entry.title.en ?? "",
    school: entry.school.name,
    year: entry.year,
    tags: badgesOf(entry),
  }));
}

/** An Experience in the table of the Backoffice (2026-11-04). */
export type ExperienceRow = {
  id: string;
  employer: string;
  title: string;
  titleEn: string;
  start: string;
  end?: string;
  domain: string;
  /** How many Skills it cites. */
  skills: number;
  /** Private, provisional, featured: shown next to the employer. */
  badges: string[];
  /** The badges and the domain: the filters of the table. */
  tags: string[];
};

/** Every Experience, in the order of the Corpus: the table sorts it by start. */
export function experienceRows(corpus: Corpus): ExperienceRow[] {
  return corpus.experiences.map((entry) => {
    const badges = badgesOf(entry);
    const domain = domainLabels[entry.domain];
    return {
      id: entry.id,
      employer: entry.employer.name,
      title: entry.title.fr,
      titleEn: entry.title.en ?? "",
      start: entry.period.start,
      ...(entry.period.end ? { end: entry.period.end } : {}),
      domain,
      skills: entry.skills.length,
      badges,
      tags: [domain, ...badges],
    };
  });
}

/** A Project in the table of the Backoffice (2026-11-04). */
export type ProjectRow = {
  id: string;
  /** Its place on the site, from 0. */
  rank: number;
  title: string;
  titleEn: string;
  status: string;
  /** How many Skills it cites. */
  skills: number;
  tags: string[];
};

/** Every Project, in its order on the site. */
export function projectRows(corpus: Corpus): ProjectRow[] {
  return corpus.projects.map((entry, rank) => ({
    id: entry.id,
    rank,
    title: entry.title.fr,
    titleEn: entry.title.en ?? "",
    status: statusLabels[entry.status],
    skills: entry.skills.length,
    tags: badgesOf(entry),
  }));
}

/** A Skill category in the table of the Backoffice (2026-11-04). */
export type CategoryRow = {
  id: string;
  /** Its place on the site, from 0. */
  rank: number;
  title: string;
  titleEn: string;
  /** Its sign on the site; « • » without one. */
  symbol: string;
  nature: string;
  /** How many Skills it holds. */
  skills: number;
  /** Its nature: the filter of the table. */
  tags: string[];
};

/** Every Skill category, in its order on the site. */
export function categoryRows(corpus: Corpus): CategoryRow[] {
  return corpus.skillCategories.map((category, rank) => {
    const nature = natureLabels[category.nature];
    return {
      id: category.id,
      rank,
      title: category.label.fr,
      titleEn: category.label.en ?? "",
      symbol: category.symbol ?? "•",
      nature,
      skills: corpus.skills.filter((skill) => skill.category === category.id)
        .length,
      tags: [nature],
    };
  });
}

/** A Skill in the table of the Backoffice (2026-11-02), in the order of the site. */
export type SkillRow = {
  id: string;
  label: string;
  labelEn?: string;
  category: string;
  /** How many Experiences and Projects cite it. */
  usages: number;
  /** Know-how cited nowhere (ADR 0007): languages and business never are orphans. */
  orphan: boolean;
  private: boolean;
};

/** Every Skill with its usages, by category then in its order on the site. */
export function skillRows(corpus: Corpus): SkillRow[] {
  const knowHow = new Set(
    corpus.skillCategories
      .filter((category) => category.nature === "skills")
      .map((category) => category.id),
  );
  const usages = new Map<string, number>();
  for (const entry of [...corpus.experiences, ...corpus.projects]) {
    for (const id of new Set(entry.skills)) {
      usages.set(id, (usages.get(id) ?? 0) + 1);
    }
  }
  return corpus.skillCategories.flatMap((category) =>
    corpus.skills
      .filter((skill) => skill.category === category.id)
      .map((skill) => {
        const count = usages.get(skill.id) ?? 0;
        return {
          id: skill.id,
          label: skill.label.fr,
          ...(skill.label.en ? { labelEn: skill.label.en } : {}),
          category: category.label.fr,
          usages: count,
          orphan: count === 0 && knowHow.has(skill.category),
          private: skill.visibility === "prive",
        };
      }),
  );
}

/** What needs attention in the Corpus: provisional Projects and orphan Skills. */
export function corpusState(corpus: Corpus): {
  provisional: Attention[];
  orphanSkills: Attention[];
} {
  return {
    provisional: corpus.projects
      .filter((project) => project.draft)
      .map((project) => ({
        id: project.id,
        label: project.title.fr,
        href: `/admin/projets/${project.id}`,
        private: project.visibility === "prive",
      })),
    orphanSkills: skillRows(corpus)
      .filter((skill) => skill.orphan)
      .map((skill) => ({
        id: skill.id,
        label: skill.label,
        href: `/admin/competences/${skill.id}`,
        private: skill.private,
      })),
  };
}
