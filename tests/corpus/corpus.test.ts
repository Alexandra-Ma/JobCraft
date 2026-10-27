import { describe, expect, it } from "vitest";
import { corpusSchema } from "@/corpus/schema";
import { fixtureCorpus as rawCorpus } from "../fixtures/corpus";

describe("Corpus", () => {
  it("respecte son schéma", () => {
    const result = corpusSchema.safeParse(rawCorpus);

    expect(result.error?.issues ?? []).toEqual([]);
  });

  it("refuse deux Compétences avec le même identifiant", () => {
    const [first] = rawCorpus.skills;
    const result = corpusSchema.safeParse({
      ...rawCorpus,
      skills: [...rawCorpus.skills, first],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain("identifiant en double");
  });
});

describe("Corpus : Projets", () => {
  it("refuse deux Projets mis en avant", () => {
    const result = corpusSchema.safeParse({
      ...rawCorpus,
      projects: rawCorpus.projects.map((project) => ({
        ...project,
        featured: true,
      })),
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "un seul Projet peut être mis en avant",
    );
  });
});

describe("Corpus : Expériences", () => {
  it("refuse une Expérience qui cite une Compétence inexistante", () => {
    const [first, ...rest] = rawCorpus.experiences;
    if (!first) throw new Error("Corpus sans Expérience");
    const result = corpusSchema.safeParse({
      ...rawCorpus,
      experiences: [{ ...first, skills: ["cobol"] }, ...rest],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain(
      "Compétence inconnue : cobol",
    );
  });

  it("refuse une période qui finit avant de commencer", () => {
    const [first, ...rest] = rawCorpus.experiences;
    if (!first) throw new Error("Corpus sans Expérience");
    const result = corpusSchema.safeParse({
      ...rawCorpus,
      experiences: [
        { ...first, period: { start: "2025-03", end: "2024-01" } },
        ...rest,
      ],
    });

    expect(result.success).toBe(false);
  });
});

describe("Corpus : données personnelles", () => {
  it("ne contient aucun numéro de téléphone", () => {
    const text = JSON.stringify(rawCorpus);

    expect(text).not.toMatch(/(?:\+33|0)\s*[1-9](?:[\s.-]*\d{2}){4}/);
  });

  it("n'expose que l'adresse e-mail professionnelle", () => {
    const emails = JSON.stringify(rawCorpus).match(/[\w.+-]+@[\w-]+\.[\w.]+/g);

    expect(emails).toEqual(["alexandra@mv-dev.fr"]);
  });
});

describe("Corpus : Projets", () => {
  const [first, ...rest] = rawCorpus.projects;
  if (!first) throw new Error("Corpus sans Projet");

  it("refuse un Projet rattaché à une Expérience inexistante", () => {
    const result = corpusSchema.safeParse({
      ...rawCorpus,
      projects: [{ ...first, setting: { experience: "nasa" } }, ...rest],
    });

    expect(result.error?.issues[0]?.message).toContain(
      "Expérience inconnue : nasa",
    );
  });

  it("refuse un Projet qui cite une Compétence inexistante", () => {
    const result = corpusSchema.safeParse({
      ...rawCorpus,
      projects: [{ ...first, skills: ["cobol"] }, ...rest],
    });

    expect(result.error?.issues[0]?.message).toContain(
      "Compétence inconnue : cobol",
    );
  });
});
