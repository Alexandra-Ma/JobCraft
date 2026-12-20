import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import { openCandidatureStore } from "@/corpus/candidature-store";
import { openCoverTextStore } from "@/corpus/cover-text-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

/** A database of its own for each test, with a Candidature to send. */
const fresh = () => {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  const db = corpus.connection();
  const candidatures = openCandidatureStore(db);
  const annonceId = openAnnonceStore(db).insert({
    text: "Développeuse React chez Acme.",
    extraction: "pasted",
    title: "Développeuse React",
    company: "Acme",
    keywords: [],
  });
  const created = candidatures.createForAnnonce({
    annonceId,
    status: "a-envoyer",
  });
  if (!created.ok) throw new Error(created.refusal);
  return { candidatures, texts: openCoverTextStore(db), id: created.id };
};

const written = {
  text: "Bonjour,\n\nCordialement,\nAlexandra",
  report: {
    facts: [{ text: "Preuve.", facts: ["profile/summary"] }],
    removed: [],
  },
  model: "scripted",
  inputTokens: 12,
  outputTokens: 34,
};

const events = (stores: ReturnType<typeof fresh>) =>
  stores.candidatures.journal(stores.id).map((event) => event.type);

describe("Textes d'une Candidature", () => {
  it("garde les Précisions d'une Candidature", () => {
    const stores = fresh();
    expect(stores.candidatures.get(stores.id)?.precisions).toBe("");

    stores.candidatures.savePrecisions(stores.id, "Écrire à Mme Durand.");

    expect(stores.candidatures.get(stores.id)?.precisions).toBe(
      "Écrire à Mme Durand.",
    );
  });

  it("garde qu'une Candidature passe par un Intermédiaire", () => {
    const stores = fresh();
    expect(stores.candidatures.get(stores.id)?.viaIntermediary).toBe(false);

    expect(stores.candidatures.saveViaIntermediary(stores.id, true)).toBe(true);
    // Saved again unchanged, nothing is written.
    expect(stores.candidatures.saveViaIntermediary(stores.id, true)).toBe(
      false,
    );

    expect(stores.candidatures.get(stores.id)?.viaIntermediary).toBe(true);
  });

  it("rédige un message : en cours, puis écrit avec son rapport et son coût", () => {
    const stores = fresh();
    expect(stores.texts.start(stores.id, "message")).toEqual({ ok: true });
    expect(stores.texts.get(stores.id, "message")).toMatchObject({
      generation: "running",
      text: "",
    });
    expect(stores.texts.states()).toEqual([
      { candidatureId: stores.id, kind: "message", generation: "running" },
    ]);

    expect(stores.texts.finish(stores.id, "message", written)).toBe(true);

    expect(stores.texts.get(stores.id, "message")).toMatchObject({
      generation: "done",
      text: written.text,
      report: written.report,
      model: "scripted",
      inputTokens: 12,
      outputTokens: 34,
    });
    // A letter of the same Candidature is another text.
    expect(stores.texts.get(stores.id, "letter")).toBeUndefined();
  });

  it("note « message rédigé » au Journal à la première rédaction seulement", () => {
    const stores = fresh();
    stores.texts.start(stores.id, "message");
    stores.texts.finish(stores.id, "message", written);
    stores.texts.start(stores.id, "message");
    stores.texts.finish(stores.id, "message", { ...written, text: "Autre." });

    expect(
      events(stores).filter((type) => type === "message-written"),
    ).toHaveLength(1);
    expect(stores.texts.get(stores.id, "message")?.text).toBe("Autre.");
  });

  it("sait si un texte a été retouché depuis sa rédaction, et combien de fois il a été rédigé", () => {
    const stores = fresh();
    stores.texts.start(stores.id, "letter");
    stores.texts.finish(stores.id, "letter", written);
    expect(stores.texts.get(stores.id, "letter")).toMatchObject({
      version: 1,
      edited: false,
    });

    // Saved as it is: not a retouch.
    stores.texts.saveText(stores.id, "letter", written.text);
    expect(stores.texts.get(stores.id, "letter")?.edited).toBe(false);
    stores.texts.saveText(stores.id, "letter", "Retouché.");
    expect(stores.texts.get(stores.id, "letter")?.edited).toBe(true);

    // Written again: the new text replaces the retouched one.
    stores.texts.start(stores.id, "letter");
    stores.texts.finish(stores.id, "letter", written);
    expect(stores.texts.get(stores.id, "letter")).toMatchObject({
      version: 2,
      edited: false,
      text: written.text,
    });
  });

  it("refuse une seconde rédaction pendant la première", () => {
    const stores = fresh();
    stores.texts.start(stores.id, "message");

    expect(stores.texts.start(stores.id, "message")).toEqual({
      ok: false,
      refusal: "running",
    });
  });

  it("une rédaction annulée ou échouée n'écrit rien, et garde le texte précédent", () => {
    const stores = fresh();
    stores.texts.start(stores.id, "message");
    stores.texts.finish(stores.id, "message", written);

    stores.texts.start(stores.id, "message");
    expect(stores.texts.cancel(stores.id, "message")).toBe(true);
    // The work under way ends after the cancellation: too late.
    expect(stores.texts.finish(stores.id, "message", written)).toBe(false);
    expect(stores.texts.fail(stores.id, "message", "Trop tard.")).toBe(false);
    expect(stores.texts.get(stores.id, "message")).toMatchObject({
      generation: "cancelled",
      text: written.text,
    });

    stores.texts.start(stores.id, "message");
    stores.texts.fail(stores.id, "message", "Clé refusée.");
    expect(stores.texts.get(stores.id, "message")).toMatchObject({
      generation: "failed",
      error: "Clé refusée.",
      text: written.text,
    });
  });

  it("enregistre le texte retouché à la main, tant que la Candidature est à envoyer", () => {
    const stores = fresh();
    expect(stores.texts.saveText(stores.id, "message", "Rien.")).toEqual({
      ok: false,
      refusal: "unknown",
    });
    stores.texts.start(stores.id, "message");
    stores.texts.finish(stores.id, "message", written);

    expect(stores.texts.saveText(stores.id, "message", "Retouché.")).toEqual({
      ok: true,
    });
    expect(stores.texts.get(stores.id, "message")?.text).toBe("Retouché.");

    stores.candidatures.setStatus(stores.id, "envoyee", "2026-12-19");
    expect(stores.texts.saveText(stores.id, "message", "Après.")).toEqual({
      ok: false,
      refusal: "sent",
    });
    expect(stores.texts.start(stores.id, "message")).toEqual({
      ok: false,
      refusal: "sent",
    });
    expect(stores.texts.get(stores.id, "message")?.text).toBe("Retouché.");
  });

  it("une Transmission n'a ni lettre ni message", () => {
    const stores = fresh();
    const created = stores.candidatures.createDirect({
      type: "transmission",
      recipient: "France Travail",
      status: "a-envoyer",
    });
    if (!created.ok) throw new Error(created.refusal);

    expect(stores.texts.start(created.id, "message")).toEqual({
      ok: false,
      refusal: "transmission",
    });
  });

  it("supprimer la Candidature supprime ses textes", () => {
    const stores = fresh();
    stores.texts.start(stores.id, "message");
    stores.texts.finish(stores.id, "message", written);

    stores.candidatures.remove(stores.id);

    expect(stores.texts.get(stores.id, "message")).toBeUndefined();
    expect(stores.texts.states()).toEqual([]);
  });
});
