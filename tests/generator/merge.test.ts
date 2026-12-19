import { describe, expect, it } from "vitest";
import { corpusStore } from "@/corpus/store";
import type { CvDraft, GeneratedCv } from "@/generator/cv";
import { factIndex, listFacts } from "@/generator/facts";
import { mergeDraft } from "@/generator/merge";

const corpus = () => corpusStore().readComplete();
const elloha = () => {
  const experience = corpus().experiences.find((e) => e.id === "elloha");
  if (!experience) throw new Error("Expérience elloha absente des fixtures");
  return experience;
};

/** A draft that only cites the Corpus: the merge must keep it as it is. */
const honest = (): CvDraft => ({
  title: elloha().title.fr,
  summary: { text: "Développeuse frontend.", facts: ["profile/summary"] },
  experiences: [
    {
      id: "elloha",
      title: elloha().title.fr,
      bullets: [
        {
          text: "Mission reformulée",
          facts: ["experiences/elloha/missions/0"],
        },
      ],
    },
  ],
  skills: ["react", "english"],
  education: [corpus().education[0]?.id ?? ""],
  keywords: [{ term: "React", facts: ["skills/react"] }],
});

/** The Experiences of a CV, and the one of elloha among them. */
const experiencesOf = (cv: GeneratedCv) => {
  const section = cv.sections.find((s) => s.kind === "experience");
  return section?.kind === "experience" ? section.items : [];
};
const ellohaOf = (cv: GeneratedCv) =>
  experiencesOf(cv).find((item) => item.experienceId === "elloha");

const cible = {
  title: "Développeuse React",
  keywords: ["React", "Kubernetes"],
};

describe("Faits du Corpus", () => {
  it("se citent par collection, identifiant et chemin", () => {
    const facts = factIndex(corpus());

    expect(facts.get("experiences/elloha/missions/0")).toBe(
      elloha().missions[0]?.fr,
    );
    expect(facts.get("skills/react")).toBe("React");
    expect(facts.get("profile/summary")).toBe(corpus().profile.summary.fr);
    expect(listFacts(corpus()).every((fact) => fact.text !== "")).toBe(true);
  });
});

describe("Fusion déterministe", () => {
  it("garde un brouillon honnête, et prend employeur, lieu et dates dans le Corpus", () => {
    const { cv, report } = mergeDraft(corpus(), honest(), cible);

    expect(report.removed).toEqual([]);
    expect(ellohaOf(cv)).toMatchObject({
      experienceId: "elloha",
      employer: elloha().employer.name,
      location: elloha().employer.location,
      start: elloha().period.start,
      bullets: [
        {
          text: "Mission reformulée",
          facts: ["experiences/elloha/missions/0"],
        },
      ],
    });
    expect(cv.header.name).toBe(corpus().profile.name);
    expect(cv.header.email).toBe(corpus().contact.email);
  });

  it("écarte une Expérience inconnue", () => {
    const draft = honest();
    draft.experiences.push({
      id: "google",
      title: "Staff Engineer",
      bullets: [],
    });

    const { cv, report } = mergeDraft(corpus(), draft, cible);

    expect(JSON.stringify(cv)).not.toContain("google");
    expect(report.removed).toContain("Expérience inconnue : google");
  });

  it("remplace un intitulé qui n'est ni celui du Corpus ni une variante", () => {
    const draft = honest();
    const [first] = draft.experiences;
    if (first) first.title = "Lead Developer Senior";

    const { cv } = mergeDraft(corpus(), { ...draft, title: "CTO" }, cible);

    expect(ellohaOf(cv)?.title).toBe(elloha().title.fr);
    expect(cv.header.title).toBe(corpus().profile.title.fr);
  });

  it("garde tout le parcours : les Expériences que le brouillon ne détaille pas sont mentionnées, sans puces", () => {
    const { cv } = mergeDraft(corpus(), honest(), cible);

    const items = experiencesOf(cv);
    expect(items.map((item) => item.experienceId).sort()).toEqual(
      corpus()
        .experiences.map((experience) => experience.id)
        .sort(),
    );
    expect(items.length).toBeGreaterThan(1);
    for (const item of items) {
      if (item.experienceId === "elloha") continue;
      const experience = corpus().experiences.find(
        (e) => e.id === item.experienceId,
      );
      expect(item).toEqual({
        experienceId: experience?.id,
        title: experience?.title.fr,
        employer: experience?.employer.name,
        location: experience?.employer.location,
        start: experience?.period.start,
        ...(experience?.period.end ? { end: experience.period.end } : {}),
        bullets: [],
      });
    }
  });

  it("range les Expériences de la plus récente à la plus ancienne, quel que soit l'ordre du brouillon", () => {
    const draft = honest();
    const oldest = corpus()
      .experiences.map((experience) => experience)
      .sort((a, b) => a.period.start.localeCompare(b.period.start))[0];
    if (!oldest) throw new Error("An Experience expected.");
    draft.experiences.unshift({
      id: oldest.id,
      title: oldest.title.fr,
      bullets: [
        { text: "Mission", facts: [`experiences/${oldest.id}/missions/0`] },
      ],
    });

    const starts = experiencesOf(mergeDraft(corpus(), draft, cible).cv).map(
      (item) => item.start,
    );

    expect(starts).toEqual([...starts].sort().reverse());
    expect(starts.at(-1)).toBe(oldest.period.start);
  });

  it("garde, mentionnée, une Expérience proposée dont aucune puce ne tient", () => {
    const draft = honest();
    const [first] = draft.experiences;
    if (first) first.bullets = [{ text: "Inventée", facts: [] }];

    const { cv, report } = mergeDraft(corpus(), draft, cible);

    expect(ellohaOf(cv)?.bullets).toEqual([]);
    expect(report.removed).toHaveLength(1);
  });

  it("retire une Compétence inconnue et range les langues à part", () => {
    const draft = honest();
    draft.skills.push("Kubernetes");

    const { cv, report } = mergeDraft(corpus(), draft, cible);

    expect(report.removed).toContain("Compétence inconnue : Kubernetes");
    const skills = cv.sections.find((s) => s.kind === "skills");
    const languages = cv.sections.find((s) => s.kind === "languages");
    expect(
      skills?.kind === "skills" && skills.skills.map((s) => s.skillId),
    ).toEqual(["react"]);
    expect(
      languages?.kind === "languages" && languages.languages[0]?.skillId,
    ).toBe("english");
  });

  it("rejette une puce sans Fait, ou qui cite un Fait inconnu", () => {
    const draft = honest();
    const [first] = draft.experiences;
    first?.bullets.push(
      { text: "A doublé le chiffre d'affaires", facts: [] },
      {
        text: "A dirigé 40 personnes",
        facts: ["experiences/elloha/missions/99"],
      },
    );

    const { cv, report } = mergeDraft(corpus(), draft, cible);

    expect(JSON.stringify(cv)).not.toContain("chiffre d'affaires");
    expect(JSON.stringify(cv)).not.toContain("40 personnes");
    expect(report.removed).toHaveLength(2);
  });

  it("signale en Écart un mot-clé de la Cible qu'aucun Fait ne couvre", () => {
    const { report } = mergeDraft(corpus(), honest(), cible);

    expect(report.keywords).toEqual([
      { term: "React", facts: ["skills/react"] },
      { term: "Kubernetes", facts: [] },
    ]);
    expect(report.gaps).toEqual(["Kubernetes"]);
  });
});
