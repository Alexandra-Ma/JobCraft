import { describe, expect, it } from "vitest";
import type { Offer } from "@/search/connectors/types";
import type { Criteria } from "@/search/criteria";
import { mismatchOf, needsReading, rejectionOf } from "@/search/filter";

const criteria: Criteria = {
  keywords: "développeur",
  location: { kind: "france" },
  contracts: [],
  workModes: [],
  maxAge: "day",
  excludedWords: ["Sénior", "stage"],
  excludedCompanies: ["Capgemini"],
};

const offer = (fields: Partial<Offer> = {}): Offer => ({
  text: "Rejoignez une équipe senior bienveillante, sans stage.",
  title: "Développeuse React",
  company: "Acme",
  closed: false,
  ...fields,
});

describe("le filtre commun", () => {
  it("garde une offre ouverte sans mot ni entreprise exclus, même si son texte les cite", () => {
    expect(rejectionOf(offer(), criteria)).toBeUndefined();
  });

  it("écarte une offre close", () => {
    expect(rejectionOf(offer({ closed: true }), criteria)).toBe("closed");
  });

  it("écarte un mot exclu de l'intitulé, sans accents ni casse, en mot entier", () => {
    expect(rejectionOf(offer({ title: "Dev React SENIOR" }), criteria)).toBe(
      "excluded-word",
    );
    expect(
      rejectionOf(offer({ title: "Stage - Développeur web" }), criteria),
    ).toBe("excluded-word");
    expect(
      rejectionOf(offer({ title: "Développeuse backstage" }), criteria),
    ).toBeUndefined();
  });

  it("écarte une entreprise exclue, même sous un nom plus long", () => {
    expect(
      rejectionOf(offer({ company: "Capgemini Engineering" }), criteria),
    ).toBe("excluded-company");
  });

  it("écarte un contrat ou un mode de travail que la Plateforme dit et que la Recherche ne veut pas", () => {
    const wanting = {
      ...criteria,
      contracts: ["cdi" as const],
      workModes: ["remote" as const, "hybrid" as const],
    };

    expect(rejectionOf(offer({ contracts: ["cdd"] }), wanting)).toBe(
      "other-contract",
    );
    expect(rejectionOf(offer({ contracts: ["other"] }), wanting)).toBe(
      "other-contract",
    );
    expect(rejectionOf(offer({ workModes: ["on-site"] }), wanting)).toBe(
      "other-work-mode",
    );
    expect(
      rejectionOf(
        offer({ contracts: ["cdi"], workModes: ["hybrid"] }),
        wanting,
      ),
    ).toBeUndefined();
    // Not said by the Plateforme: kept, its text is read.
    expect(rejectionOf(offer(), wanting)).toBeUndefined();
  });
});

describe("le contrat et le Mode de travail d'une offre", () => {
  const remoteCdi: Criteria = {
    ...criteria,
    contracts: ["cdi"],
    workModes: ["remote"],
  };

  it("gardent une offre dont un des choix est voulu", () => {
    expect(
      mismatchOf(
        { contracts: ["cdd", "cdi"], workModes: ["hybrid", "remote"] },
        remoteCdi,
      ),
    ).toBeUndefined();
  });

  it("gardent une offre muette sur son contrat, ou sur son Mode de travail pour un Profil qui accepte autre chose que le télétravail", () => {
    expect(mismatchOf({ contracts: [] }, remoteCdi)).toBeUndefined();
    expect(
      mismatchOf(
        { workModes: [] },
        { ...criteria, workModes: ["remote", "hybrid"] },
      ),
    ).toBeUndefined();
  });

  it("écartent une offre muette sur son Mode de travail pour un Profil en télétravail seulement", () => {
    expect(mismatchOf({ workModes: [] }, remoteCdi)).toBe("other-work-mode");
  });

  it("gardent une offre muette d'un Connecteur qui ne donne qu'un extrait, même en télétravail seulement (ADR 0014)", () => {
    expect(
      mismatchOf({ workModes: [] }, remoteCdi, { excerptOnly: true }),
    ).toBeUndefined();
    expect(
      mismatchOf({ workModes: ["on-site"] }, remoteCdi, { excerptOnly: true }),
    ).toBe("other-work-mode");
  });

  it("écartent une offre dont aucun choix n'est voulu", () => {
    expect(mismatchOf({ contracts: ["freelance"] }, remoteCdi)).toBe(
      "other-contract",
    );
    expect(mismatchOf({ workModes: ["on-site", "hybrid"] }, remoteCdi)).toBe(
      "other-work-mode",
    );
  });

  it("n'écartent rien quand le Profil de recherche ne coche rien", () => {
    expect(
      mismatchOf({ contracts: ["other"], workModes: ["on-site"] }, criteria),
    ).toBeUndefined();
  });

  it("demandent une lecture seulement pour ce que le Profil veut et que la Plateforme n'a pas dit", () => {
    expect(needsReading({}, criteria)).toBe(false);
    expect(needsReading({}, { ...criteria, workModes: ["remote"] })).toBe(true);
    expect(
      needsReading({ contracts: ["cdi"] }, { ...criteria, contracts: ["cdi"] }),
    ).toBe(false);
    expect(needsReading({ contracts: ["cdi"] }, remoteCdi)).toBe(true);
  });
});
