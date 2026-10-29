import type { Corpus } from "@/corpus/schema";

/** An element the home page points to, with a link to fix it. */
export type Attention = {
  id: string;
  label: string;
  href: string;
  private: boolean;
};

/** What needs attention in the Corpus: provisional Projects and orphan Skills. */
export function corpusState(corpus: Corpus): {
  provisional: Attention[];
  orphanSkills: Attention[];
} {
  // Only know-how must be justified (ADR 0007): languages and business never are orphans.
  const knowHow = new Set(
    corpus.skillCategories
      .filter((category) => category.nature === "skills")
      .map((category) => category.id),
  );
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
      .filter((skill) => knowHow.has(skill.category) && !cited.has(skill.id))
      .map((skill) => ({
        id: skill.id,
        label: skill.label.fr,
        href: `/admin/competences/${skill.id}`,
        private: skill.visibility === "prive",
      })),
  };
}
