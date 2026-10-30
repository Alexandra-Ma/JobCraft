import { describe, expect, it } from "vitest";
import { corpusStore } from "@/corpus/store";
import type { CvDraft } from "@/generator/cv";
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
    const experience = cv.sections.find((s) => s.kind === "experience");
    expect(
      experience?.kind === "experience" && experience.items[0],
    ).toMatchObject({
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

    const experience = cv.sections.find((s) => s.kind === "experience");
    expect(
      experience?.kind === "experience" && experience.items[0]?.title,
    ).toBe(elloha().title.fr);
    expect(cv.header.title).toBe(corpus().profile.title.fr);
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
