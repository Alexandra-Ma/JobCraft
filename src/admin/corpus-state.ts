import type { Corpus, SkillCategory } from "@/corpus/schema";

/** An element the home page points to, with a link to fix it. */
export type Attention = {
  id: string;
  label: string;
  href: string;
  private: boolean;
};

/**
 * Languages and business Skills need no Experience or Project to justify them: they are
 * never orphans (until the Nature of a Skill category says so, ADR 0007).
 */
const neverOrphan: readonly SkillCategory[] = ["language", "business"];

/** What needs attention in the Corpus: provisional Projects and orphan Skills. */
export function corpusState(corpus: Corpus): {
  provisional: Attention[];
  orphanSkills: Attention[];
} {
  const cited = new Set(
    [...corpus.experiences, ...corpus.projects].flatMap(
      (entry) => entry.skills,
    ),
  );
  return {
    provisional: corpus.projects
      .filter((project) => project.draft)
      .map((project) => ({
        id: project.id,
        label: project.title.fr,
        href: `/admin/projets/${project.id}`,
        private: project.visibility === "prive",
      })),
    orphanSkills: corpus.skills
      .filter(
        (skill) =>
          !neverOrphan.includes(skill.category) && !cited.has(skill.id),
      )
      .map((skill) => ({
        id: skill.id,
        label: skill.label.fr,
        href: `/admin/competences/${skill.id}`,
        private: skill.visibility === "prive",
      })),
  };
}
