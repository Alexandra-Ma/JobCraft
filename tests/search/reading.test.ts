import { describe, expect, it } from "vitest";
import { scriptedProvider } from "@/generator/provider";
import { demoReader, readOffer } from "@/search/reading";

const offer = {
  title: "Développeur React CDI (H/F)",
  text: "Poste en télétravail complet.",
};

describe("la lecture d'une offre par le LLM", () => {
  it("donne au LLM les règles, le titre et le texte de l'offre", async () => {
    const { provider, requests } = scriptedProvider([
      { workModes: ["remote"], contracts: ["cdi"] },
    ]);

    const result = await readOffer(provider, offer);

    expect(result.reading).toEqual({
      workModes: ["remote"],
      contracts: ["cdi"],
    });
    expect(requests).toHaveLength(1);
    expect(requests[0]?.system).toContain("Tu ne devines rien");
    expect(requests[0]?.content).toContain(offer.title);
    expect(requests[0]?.content).toContain(offer.text);
  });

  it("redemande une fois une sortie invalide, en disant pourquoi", async () => {
    const { provider, requests } = scriptedProvider([
      { workModes: ["partout"], contracts: [] },
      { workModes: [], contracts: [] },
    ]);

    const result = await readOffer(provider, offer);

    expect(result.reading).toEqual({ workModes: [], contracts: [] });
    expect(requests[1]?.previousError).toContain("workModes");
  });

  it("échoue après deux sorties invalides", async () => {
    const { provider } = scriptedProvider(["?", "?"]);

    await expect(readOffer(provider, offer)).rejects.toThrow(
      "Lecture de l'offre invalide",
    );
  });
});

describe("la lecture de démonstration", () => {
  it("lit le Mode de travail et le contrat par des mots", async () => {
    if ("unavailable" in demoReader) throw new Error("La démo lit toujours.");
    expect(
      (await demoReader.read({ ...offer, closed: false })).reading,
    ).toEqual({
      workModes: ["remote"],
      contracts: ["cdi"],
    });
    expect(
      (
        await demoReader.read({
          title: "Développeuse",
          text: "Poste sur site à Lyon.",
          closed: false,
        })
      ).reading,
    ).toEqual({ workModes: ["on-site"], contracts: [] });
  });
});
