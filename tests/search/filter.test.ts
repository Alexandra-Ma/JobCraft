import { describe, expect, it } from "vitest";
import type { Offer } from "@/search/connectors/types";
import type { Criteria } from "@/search/criteria";
import { rejectionOf } from "@/search/filter";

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
});
