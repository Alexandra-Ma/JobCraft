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
