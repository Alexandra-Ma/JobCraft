import { describe, expect, it } from "vitest";
import { rawCorpus } from "@/corpus";
import { corpusSchema } from "@/corpus/schema";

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
