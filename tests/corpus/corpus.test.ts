import { describe, expect, it } from "vitest";
import { rawCorpus } from "@/corpus";
import { corpusSchema } from "@/corpus/schema";

describe("Corpus", () => {
  it("respecte son schéma", () => {
    const result = corpusSchema.safeParse(rawCorpus);

    expect(result.error?.issues ?? []).toEqual([]);
  });
});
