import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import {
  type CandidatureRow,
  daysBetween,
  daysWithoutNews,
  isToRelance,
  openCandidatureStore,
  parisToday,
  toRelance,
} from "@/corpus/candidature-store";
import { openSettingsStore } from "@/corpus/settings-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

/** A database of its own for each test. */
const fresh = () => {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  const db = corpus.connection();
  return {
    db,
    annonces: openAnnonceStore(db),
    candidatures: openCandidatureStore(db),
    settings: openSettingsStore(db),
  };
};

const row = (
  fields: Partial<Pick<CandidatureRow, "type" | "status" | "statusAt">>,
): Pick<CandidatureRow, "type" | "status" | "statusAt"> => ({
  type: "annonce",
  status: "envoyee",
  statusAt: "2026-10-20",
  ...fields,
});

describe("les Réglages", () => {
  it("ont un seuil de relance de 7 jours tant qu'on n'en a pas enregistré", () => {
    expect(fresh().settings.read()).toMatchObject({ relanceThreshold: 7 });
  });

  it("gardent le seuil enregistré, de 1 à 60 jours", () => {
    const { settings } = fresh();

    expect(settings.save({ relanceThreshold: 14 })).toMatchObject({
      relanceThreshold: 14,
    });
    expect(settings.read()).toMatchObject({ relanceThreshold: 14 });
    expect(() => settings.save({ relanceThreshold: 0 })).toThrow();
    expect(() => settings.save({ relanceThreshold: 61 })).toThrow();
    expect(settings.read()).toMatchObject({ relanceThreshold: 14 });
  });

  it("reprennent le défaut quand une valeur enregistrée n'est plus valide", () => {
    const { db, settings } = fresh();
    db.prepare(
      "INSERT INTO reglages (key, value, updated_at) VALUES ('relanceThreshold', '\"sept\"', '2026-10-31')",
    ).run();

    expect(settings.read()).toMatchObject({ relanceThreshold: 7 });
  });

  it("gardent les Consignes de rédaction et les Lettres modèles, vides par défaut", () => {
    const { settings } = fresh();
    expect(settings.read()).toMatchObject({
      writingInstructions: "",
      modelLetter1: "",
      modelLetter2: "",
    });

    settings.save({ writingInstructions: "Toujours vouvoyer." });
    settings.save({ modelLetter1: "Madame, Monsieur," });

    // Each setting on its own: saving one leaves the others as they are.
    expect(settings.read()).toEqual({
      relanceThreshold: 7,
      writingInstructions: "Toujours vouvoyer.",
      modelLetter1: "Madame, Monsieur,",
      modelLetter2: "",
    });
    expect(() =>
      settings.save({ writingInstructions: "x".repeat(2501) }),
    ).toThrow();
    expect(() => settings.save({ modelLetter2: "x".repeat(3001) })).toThrow();
  });
});

describe("les jours sans nouvelle", () => {
  it("se comptent en jours de calendrier, d'une date déclarée à aujourd'hui", () => {
    expect(daysBetween("2026-10-20", "2026-10-31")).toBe(11);
    // Over the change to winter time (25 October 2026): still whole days.
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
    expect(daysWithoutNews(row({}), "2026-10-31")).toBe(11);
  });

  it("ne valent que pour une Candidature qui attend des nouvelles", () => {
    expect(daysWithoutNews(row({ status: "relancee" }), "2026-10-31")).toBe(11);
    expect(daysWithoutNews(row({ status: "entretien" }), "2026-10-31")).toBe(
      11,
    );
    expect(
      daysWithoutNews(row({ status: "a-envoyer" }), "2026-10-31"),
    ).toBeUndefined();
    expect(
      daysWithoutNews(row({ status: "refusee" }), "2026-10-31"),
    ).toBeUndefined();
  });

  it("aujourd'hui, c'est le jour à Paris", () => {
    // 23:30 UTC on 31 October is already 1 November in Paris (UTC+1).
    expect(parisToday(new Date("2026-10-31T23:30:00Z"))).toBe("2026-11-01");
  });
});

describe("à relancer", () => {
  it("une réponse à une Annonce ou une spontanée, envoyée ou relancée, depuis le seuil", () => {
    const today = "2026-10-31";
    expect(isToRelance(row({ statusAt: "2026-10-24" }), 7, today)).toBe(true);
    expect(isToRelance(row({ statusAt: "2026-10-25" }), 7, today)).toBe(false);
    expect(
      isToRelance(row({ type: "spontanee", status: "relancee" }), 7, today),
    ).toBe(true);
  });

  it("jamais une Transmission, ni une Candidature à envoyer, en entretien ou close", () => {
    const today = "2026-10-31";
    expect(isToRelance(row({ type: "transmission" }), 7, today)).toBe(false);
    for (const status of [
      "a-envoyer",
      "entretien",
      "refusee",
      "offre",
      "abandonnee",
    ] as const) {
      expect(isToRelance(row({ status }), 7, today), status).toBe(false);
    }
  });

  it("repart de zéro après un changement de statut ou une relance", () => {
    const { annonces, candidatures } = fresh();
    const annonceId = annonces.insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev",
      company: "Acme",
      keywords: [],
    });
    const created = candidatures.createForAnnonce({
      annonceId,
      status: "envoyee",
      sentAt: "2026-10-01",
    });
    if (!created.ok) throw new Error(created.refusal);
    const today = "2026-10-31";
    expect(
      toRelance(candidatures.tracked(), 7, today).map((found) => found.id),
    ).toEqual([created.id]);

    candidatures.relance(created.id, "2026-10-30");

    expect(toRelance(candidatures.tracked(), 7, today)).toEqual([]);
    expect(
      daysWithoutNews(candidatures.get(created.id) ?? row({}), today),
    ).toBe(1);
  });

  it("classe les Candidatures à relancer de la plus ancienne nouvelle à la plus récente", () => {
    const rows = [
      { ...row({ statusAt: "2026-10-10" }), id: 1 },
      { ...row({ statusAt: "2026-10-01" }), id: 2 },
      { ...row({ statusAt: "2026-10-29" }), id: 3 },
    ].map((fields) => ({
      ...fields,
      notes: "",
      precisions: "",
      viaIntermediary: false,
      createdAt: "",
      updatedAt: "",
    }));

    expect(toRelance(rows, 7, "2026-10-31").map((found) => found.id)).toEqual([
      2, 1,
    ]);
  });
});
