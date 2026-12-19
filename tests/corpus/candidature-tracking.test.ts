import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import { openCandidatureStore, undoDelay } from "@/corpus/candidature-store";
import { openCvStore } from "@/corpus/cv-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import type { Annonce } from "@/generator/cv";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

const annonce: Annonce = {
  text: "Développeuse React chez Acme.",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Acme",
  keywords: [],
};

/** A database of its own, with an Annonce and its Candidature to send, with a CV. */
const tracked = (cv: "draft" | "frozen" | "none" = "none") => {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  const db = corpus.connection();
  const annonces = openAnnonceStore(db);
  const cvs = openCvStore(db);
  const candidatures = openCandidatureStore(db);
  const annonceId = annonces.insert(annonce);
  let cvId: number | undefined;
  if (cv !== "none") {
    cvId = cvs.start({ kind: "annonce", annonce }, "Acme", annonceId);
    db.prepare(
      "UPDATE cvs SET generation = 'done', status = ? WHERE id = ?",
    ).run(cv, cvId);
  }
  const created = candidatures.createForAnnonce({
    annonceId,
    ...(cvId === undefined ? {} : { cvId }),
    status: "a-envoyer",
  });
  if (!created.ok) throw new Error(created.refusal);
  return { db, annonces, cvs, candidatures, annonceId, cvId, id: created.id };
};

/** A frozen CV of its own, for the same Annonce. */
const frozenCv = (stores: ReturnType<typeof tracked>) => {
  const id = stores.cvs.start(
    { kind: "annonce", annonce },
    "Acme figé",
    stores.annonceId,
  );
  stores.db
    .prepare(
      "UPDATE cvs SET generation = 'done', status = 'frozen' WHERE id = ?",
    )
    .run(id);
  return id;
};

describe("changer le statut d'une Candidature", () => {
  it("date le changement, le recopie, et l'inscrit au Journal", () => {
    const stores = tracked("frozen");

    const sent = stores.candidatures.setStatus(
      stores.id,
      "envoyee",
      "2026-10-20",
    );
    const interview = stores.candidatures.setStatus(
      stores.id,
      "entretien",
      "2026-10-27",
    );

    expect(sent.ok && interview.ok).toBe(true);
    expect(stores.candidatures.get(stores.id)).toMatchObject({
      status: "entretien",
      statusAt: "2026-10-27",
      sentAt: "2026-10-20",
    });
    expect(
      stores.candidatures
        .journal(stores.id)
        .filter((event) => event.type === "status")
        .map((event) => [event.data.from, event.data.to, event.declaredAt]),
    ).toEqual([
      [null, "a-envoyer", expect.any(String)],
      ["a-envoyer", "envoyee", "2026-10-20"],
      ["envoyee", "entretien", "2026-10-27"],
    ]);
  });

  it("refuse d'envoyer avec un brouillon, et le même statut", () => {
    const stores = tracked("draft");

    expect(
      stores.candidatures.setStatus(stores.id, "envoyee", "2026-10-20"),
    ).toEqual({ ok: false, refusal: "cv-draft" });
    expect(
      stores.candidatures.setStatus(stores.id, "a-envoyer", "2026-10-20"),
    ).toEqual({ ok: false, refusal: "same" });
    expect(stores.candidatures.get(stores.id)?.status).toBe("a-envoyer");
  });

  it("revenue à envoyer, elle perd sa date d'envoi", () => {
    const stores = tracked();
    stores.candidatures.setStatus(stores.id, "envoyee", "2026-10-20");

    stores.candidatures.setStatus(stores.id, "a-envoyer", "2026-10-21");

    expect(stores.candidatures.get(stores.id)?.sentAt).toBeUndefined();
  });
});

describe("annuler une erreur de clic", () => {
  it("remet le statut, ses dates, et retire l'événement, dans le délai", () => {
    const stores = tracked();
    const change = stores.candidatures.setStatus(
      stores.id,
      "envoyee",
      "2026-10-20",
    );
    if (!change.ok) throw new Error(change.refusal);

    expect(stores.candidatures.undo(change.eventId)).toBe(true);

    const row = stores.candidatures.get(stores.id);
    expect(row?.status).toBe("a-envoyer");
    expect(row?.sentAt).toBeUndefined();
    expect(
      stores.candidatures.journal(stores.id).map((event) => event.type),
    ).toEqual(["created", "status"]);
  });

  it("refuse après le délai, ou pour un événement qui n'est plus le dernier", () => {
    const stores = tracked();
    const sent = stores.candidatures.setStatus(
      stores.id,
      "envoyee",
      "2026-10-20",
    );
    if (!sent.ok) throw new Error(sent.refusal);
    const late = new Date(Date.now() + undoDelay + 1000);

    expect(stores.candidatures.undo(sent.eventId, late)).toBe(false);
    stores.candidatures.relance(stores.id, "2026-10-27");
    expect(stores.candidatures.undo(sent.eventId)).toBe(false);
    expect(stores.candidatures.get(stores.id)?.status).toBe("relancee");
  });
});

describe("relancer", () => {
  it("compte chaque relance, datée, et passe à relancée", () => {
    const stores = tracked();
    stores.candidatures.setStatus(stores.id, "envoyee", "2026-10-20");

    stores.candidatures.relance(stores.id, "2026-10-27");
    stores.candidatures.relance(stores.id, "2026-11-03");

    expect(stores.candidatures.relances(stores.id)).toEqual([
      "2026-10-27",
      "2026-11-03",
    ]);
    expect(stores.candidatures.get(stores.id)).toMatchObject({
      status: "relancee",
      statusAt: "2026-11-03",
      sentAt: "2026-10-20",
    });
    expect(stores.candidatures.tracked()[0]?.relances).toHaveLength(2);
  });

  it("refuse une Candidature pas encore envoyée ; choisir « relancée » est une relance", () => {
    const stores = tracked();

    expect(stores.candidatures.relance(stores.id, "2026-10-27")).toEqual({
      ok: false,
      refusal: "not-sent",
    });
    stores.candidatures.setStatus(stores.id, "envoyee", "2026-10-20");
    stores.candidatures.setStatus(stores.id, "relancee", "2026-10-27");
    expect(stores.candidatures.relances(stores.id)).toEqual(["2026-10-27"]);
  });
});

describe("le CV, les notes, la suppression", () => {
  it("change le CV tant qu'elle est à envoyer, et le dit au Journal", () => {
    const stores = tracked("draft");
    const other = frozenCv(stores);

    expect(stores.candidatures.changeCv(stores.id, other)).toEqual({
      ok: true,
    });
    expect(stores.candidatures.changeCv(stores.id, other)).toEqual({
      ok: false,
      refusal: "same",
    });
    expect(stores.candidatures.changeCv(stores.id, undefined)).toEqual({
      ok: true,
    });
    expect(
      stores.candidatures
        .journal(stores.id)
        .filter((event) => event.type === "cv-changed")
        .map((event) => event.data),
    ).toEqual([
      { from: stores.cvId, to: other },
      { from: other, to: null },
    ]);
  });

  it("ne change, n'ajoute ni ne retire plus le CV une fois partie", () => {
    const stores = tracked("draft");
    const other = frozenCv(stores);
    stores.candidatures.changeCv(stores.id, other);
    stores.candidatures.setStatus(stores.id, "envoyee", "2026-10-20");

    for (const cv of [stores.cvId, undefined]) {
      expect(stores.candidatures.changeCv(stores.id, cv)).toEqual({
        ok: false,
        refusal: "sent",
      });
    }
    expect(stores.candidatures.get(stores.id)?.cv?.id).toBe(other);

    // Sent without a CV: none can be added either.
    stores.candidatures.setStatus(stores.id, "a-envoyer", "2026-10-21");
    stores.candidatures.changeCv(stores.id, undefined);
    stores.candidatures.setStatus(stores.id, "envoyee", "2026-10-22");
    expect(stores.candidatures.changeCv(stores.id, other)).toEqual({
      ok: false,
      refusal: "sent",
    });

    // The way out: back to « à envoyer », it changes again.
    stores.candidatures.setStatus(stores.id, "a-envoyer", "2026-10-23");
    expect(stores.candidatures.changeCv(stores.id, other)).toEqual({
      ok: true,
    });
  });

  it("garde les notes", () => {
    const stores = tracked();

    stores.candidatures.saveNotes(stores.id, "Contact : Léa, RH.");

    expect(stores.candidatures.get(stores.id)?.notes).toBe(
      "Contact : Léa, RH.",
    );
  });

  it("supprime la Candidature et son Journal ; l'Annonce redevient à traiter, le CV reste", () => {
    const stores = tracked("frozen");
    stores.candidatures.setStatus(stores.id, "envoyee", "2026-10-20");

    expect(stores.candidatures.remove(stores.id)).toBe(true);

    expect(stores.candidatures.get(stores.id)).toBeUndefined();
    expect(stores.candidatures.journal(stores.id)).toEqual([]);
    expect(stores.annonces.get(stores.annonceId)?.status).toBe("a-traiter");
    expect(stores.cvId && stores.cvs.get(stores.cvId)).toBeTruthy();
  });
});

describe("la Liste", () => {
  it("met les Candidatures à envoyer d'abord, puis les envoyées de la plus récente à la plus ancienne", () => {
    const stores = tracked();
    const second = stores.annonces.insert({ ...annonce, title: "Seconde" });
    const third = stores.annonces.insert({ ...annonce, title: "Troisième" });
    const early = stores.candidatures.createForAnnonce({
      annonceId: second,
      status: "envoyee",
      sentAt: "2026-10-01",
    });
    const late = stores.candidatures.createForAnnonce({
      annonceId: third,
      status: "envoyee",
      sentAt: "2026-10-15",
    });
    if (!early.ok || !late.ok) throw new Error("not created");

    expect(stores.candidatures.tracked().map((row) => row.id)).toEqual([
      stores.id,
      late.id,
      early.id,
    ]);
    expect(stores.candidatures.tracked()[0]?.offerDate).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
  });
});
