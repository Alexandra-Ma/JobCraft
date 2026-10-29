import { describe, expect, it } from "vitest";
import { corpusState } from "@/admin/corpus-state";
import { corpusStore } from "@/corpus/store";

const corpus = () => corpusStore().readComplete();

describe("État du Corpus", () => {
  it("liste les Projets provisoires, avec un lien vers chacun", () => {
    const base = corpus();
    const drafts = base.projects.filter((project) => project.draft);

    expect(corpusState(base).provisional.map((item) => item.id)).toEqual(
      drafts.map((project) => project.id),
    );
    expect(corpusState(base).provisional[0]?.href).toBe(
      `/admin/projets/${drafts[0]?.id}`,
    );
  });

  it("trouve une Compétence citée par aucune Expérience ni aucun Projet", () => {
    const base = corpus();
    const corpusWithOrphan = {
      ...base,
      skills: [
        ...base.skills,
        {
          id: "orpheline",
          label: { fr: "Orpheline" },
          category: "frontend" as const,
          visibility: "public" as const,
        },
      ],
    };

    expect(corpusState(corpusWithOrphan).orphanSkills).toContainEqual({
      id: "orpheline",
      label: "Orpheline",
      href: "/admin/competences/orpheline",
      private: false,
    });
  });

  it("ne compte pas une Compétence citée par un Projet seulement", () => {
    const base = corpus();
    const project = base.projects[0];
    if (!project) throw new Error("Aucun Projet dans les fixtures");
    const citedByProject = project.skills[0];

    expect(corpusState(base).orphanSkills.map((item) => item.id)).not.toContain(
      citedByProject,
    );
  });

  it("ne compte jamais les langues ni les compétences métier", () => {
    const base = corpus();
    const uncited = {
      ...base,
      experiences: base.experiences.map((entry) => ({ ...entry, skills: [] })),
      projects: base.projects.map((entry) => ({ ...entry, skills: [] })),
    };
    const orphans = corpusState(uncited).orphanSkills.map((item) => item.id);
    const exempt = base.skills.filter(
      (skill) => skill.category === "language" || skill.category === "business",
    );

    expect(exempt.length).toBeGreaterThan(0);
    for (const skill of exempt) expect(orphans).not.toContain(skill.id);
    expect(orphans.length).toBe(base.skills.length - exempt.length);
  });
});
