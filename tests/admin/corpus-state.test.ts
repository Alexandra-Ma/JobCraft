import { describe, expect, it } from "vitest";
import {
  categoryRows,
  corpusState,
  educationRows,
  experienceRows,
  projectRows,
  skillRows,
} from "@/admin/corpus-state";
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

describe("Table des Compétences", () => {
  it("suit l'ordre du site : les catégories dans le leur, puis l'ordre dans chacune", () => {
    const base = corpus();
    const expected = base.skillCategories.flatMap((category) =>
      base.skills
        .filter((skill) => skill.category === category.id)
        .map((skill) => skill.id),
    );

    expect(skillRows(base).map((row) => row.id)).toEqual(expected);
  });

  it("compte les Expériences et les Projets qui citent chaque Compétence", () => {
    const base = corpus();
    const cited = (id: string) =>
      [...base.experiences, ...base.projects].filter((entry) =>
        entry.skills.includes(id),
      ).length;

    for (const row of skillRows(base)) expect(row.usages).toBe(cited(row.id));
  });

  it("une orpheline a 0 utilisation ; une langue sans utilisation n'en est pas une", () => {
    const base = corpus();
    const uncited = {
      ...base,
      experiences: base.experiences.map((entry) => ({ ...entry, skills: [] })),
      projects: base.projects.map((entry) => ({ ...entry, skills: [] })),
    };
    const rows = skillRows(uncited);
    const language = rows.find((row) => row.category === "Langues");

    expect(rows.every((row) => row.usages === 0)).toBe(true);
    expect(language?.orphan).toBe(false);
    expect(rows.filter((row) => row.orphan).map((row) => row.id)).toEqual(
      corpusState(uncited).orphanSkills.map((item) => item.id),
    );
  });
});

describe("Lignes de la table de la Formation", () => {
  it("donne chaque Formation avec son école, son année et ses pastilles", () => {
    const base = corpus();
    const [first] = base.education;
    if (!first) throw new Error("Aucune Formation dans les fixtures");
    const withBadges = {
      ...base,
      education: [
        { ...first, visibility: "prive" as const, draft: true as const },
        ...base.education.slice(1),
      ],
    };

    const rows = educationRows(withBadges);
    expect(rows).toHaveLength(base.education.length);
    expect(rows[0]).toEqual({
      id: first.id,
      title: first.title.fr,
      titleEn: first.title.en ?? "",
      school: first.school.name,
      year: first.year,
      tags: ["privé", "provisoire"],
    });
  });
});

describe("Lignes de la table des Expériences", () => {
  it("donne l'employeur, le poste, la période, le domaine et le nombre de Compétences", () => {
    const base = corpus();
    const [first] = base.experiences;
    if (!first) throw new Error("Aucune Expérience dans les fixtures");
    const withBadges = {
      ...base,
      experiences: [
        { ...first, featured: true as const },
        ...base.experiences.slice(1),
      ],
    };

    const [row] = experienceRows(withBadges);
    expect(row).toMatchObject({
      id: first.id,
      employer: first.employer.name,
      title: first.title.fr,
      start: first.period.start,
      skills: first.skills.length,
      badges: ["phare"],
    });
    expect(row?.tags[0]).toBe(row?.domain);
    expect(row?.tags).toContain("phare");
  });

  it("n'a pas de fin pour une Expérience en cours", () => {
    const current = experienceRows(corpus()).find((row) => row.id === "elloha");
    expect(current?.end).toBeUndefined();
  });
});

describe("Lignes de la table des Projets", () => {
  it("donne chaque Projet à son rang sur le site, avec son statut et ses pastilles", () => {
    const base = corpus();
    const rows = projectRows(base);
    expect(rows.map((row) => row.id)).toEqual(
      base.projects.map((project) => project.id),
    );
    expect(rows.map((row) => row.rank)).toEqual(base.projects.map((_, i) => i));
    const draft = base.projects.find((project) => project.draft);
    expect(rows.find((row) => row.id === draft?.id)?.tags).toContain(
      "provisoire",
    );
  });
});

describe("Lignes de la table des Catégories", () => {
  it("donne chaque Catégorie à son rang, avec sa Nature et son nombre de Compétences", () => {
    const base = corpus();
    const rows = categoryRows(base);
    expect(rows.map((row) => row.id)).toEqual(
      base.skillCategories.map((category) => category.id),
    );
    const frontend = rows.find((row) => row.id === "frontend");
    expect(frontend).toMatchObject({
      nature: "Savoir-faire",
      tags: ["Savoir-faire"],
      skills: base.skills.filter((skill) => skill.category === "frontend")
        .length,
    });
  });

  it("montre « • » pour une Catégorie sans symbole", () => {
    const base = corpus();
    const [first] = base.skillCategories;
    if (!first) throw new Error("Aucune Catégorie dans les fixtures");
    const { symbol: _, ...bare } = first;
    expect(categoryRows({ ...base, skillCategories: [bare] })[0]?.symbol).toBe(
      "•",
    );
  });
});
