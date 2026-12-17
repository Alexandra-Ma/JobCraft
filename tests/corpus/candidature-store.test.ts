import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import { openCandidatureStore, parisToday } from "@/corpus/candidature-store";
import { openCvStore } from "@/corpus/cv-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import type { Annonce } from "@/generator/cv";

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
    cvs: openCvStore(db),
    candidatures: openCandidatureStore(db),
  };
};

const annonce: Annonce = {
  text: "Développeuse React chez Acme.",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Acme",
  keywords: [],
};

/** A CV for the Annonce, frozen or still a draft. */
const cvFor = (
  stores: ReturnType<typeof fresh>,
  annonceId: number,
  frozen: boolean,
) => {
  const id = stores.cvs.start(
    { kind: "annonce", annonce },
    "Acme · Développeuse React",
    annonceId,
  );
  stores.db
    .prepare("UPDATE cvs SET generation = 'done', status = ? WHERE id = ?")
    .run(frozen ? "frozen" : "draft", id);
  return id;
};

describe("la Candidature d'une Annonce", () => {
  it("se crée envoyée avec un CV figé : l'Annonce est retenue, le Journal daté", () => {
    const stores = fresh();
    const annonceId = stores.annonces.insert(annonce);
    const cvId = cvFor(stores, annonceId, true);

    const created = stores.candidatures.createForAnnonce({
      annonceId,
      cvId,
      status: "envoyee",
      sentAt: "2026-10-28",
    });

    if (!created.ok) throw new Error(created.refusal);
    expect(stores.candidatures.get(created.id)).toMatchObject({
      type: "annonce",
      annonceId,
      title: "Développeuse React",
      recipient: "Acme",
      status: "envoyee",
      statusAt: "2026-10-28",
      sentAt: "2026-10-28",
      cv: { id: cvId, frozen: true },
    });
    expect(stores.annonces.get(annonceId)).toMatchObject({
      status: "retenue",
      candidatureId: created.id,
    });
    expect(
      stores.candidatures
        .journal(created.id)
        .map((event) => [event.type, event.data, event.declaredAt]),
    ).toEqual([
      ["created", { type: "annonce" }, parisToday()],
      ["cv-attached", { cv: cvId }, parisToday()],
      ["status", { from: null, to: "envoyee" }, "2026-10-28"],
    ]);
  });

  it("à envoyer, accepte un brouillon et n'a pas de date d'envoi", () => {
    const stores = fresh();
    const annonceId = stores.annonces.insert(annonce);
    const cvId = cvFor(stores, annonceId, false);

    const created = stores.candidatures.createForAnnonce({
      annonceId,
      cvId,
      status: "a-envoyer",
    });

    if (!created.ok) throw new Error(created.refusal);
    const row = stores.candidatures.get(created.id);
    expect(row).toMatchObject({ status: "a-envoyer", statusAt: parisToday() });
    expect(row?.sentAt).toBeUndefined();
  });

  it("envoyée, refuse un brouillon, et rien ne change", () => {
    const stores = fresh();
    const annonceId = stores.annonces.insert(annonce);
    const cvId = cvFor(stores, annonceId, false);

    expect(
      stores.candidatures.createForAnnonce({
        annonceId,
        cvId,
        status: "envoyee",
        sentAt: "2026-10-28",
      }),
    ).toEqual({ ok: false, refusal: "cv-draft" });
    expect(stores.candidatures.list()).toEqual([]);
    expect(stores.annonces.get(annonceId)?.status).toBe("a-traiter");
  });

  it("se crée pour une Annonce écartée, qui est reprise : retenue, à la date du jour", () => {
    const stores = fresh();
    const annonceId = stores.annonces.insert(annonce);
    stores.annonces.setStatus(annonceId, "ecartee", "Trop loin");
    const before = stores.annonces.get(annonceId)?.statusAt ?? "";

    const created = stores.candidatures.createForAnnonce({
      annonceId,
      status: "a-envoyer",
    });

    expect(created.ok).toBe(true);
    // Its Motif does not outlive the status it explained.
    expect(stores.annonces.get(annonceId)?.statusReason).toBeUndefined();
    const row = stores.annonces.get(annonceId);
    expect(row?.status).toBe("retenue");
    expect(row && row.statusAt >= before).toBe(true);
  });

  it("une seule par Annonce, et jamais pour une Annonce morte", () => {
    const stores = fresh();
    const answered = stores.annonces.insert(annonce);
    stores.candidatures.createForAnnonce({
      annonceId: answered,
      status: "a-envoyer",
    });
    const expired = stores.annonces.insert(annonce);
    stores.annonces.setStatus(expired, "expiree");

    expect(
      stores.candidatures.createForAnnonce({
        annonceId: answered,
        status: "a-envoyer",
      }),
    ).toEqual({ ok: false, refusal: "annonce-answered" });
    expect(
      stores.candidatures.createForAnnonce({
        annonceId: expired,
        status: "a-envoyer",
      }),
    ).toEqual({ ok: false, refusal: "annonce-dead" });
    expect(
      stores.candidatures.createForAnnonce({
        annonceId: 999,
        status: "a-envoyer",
      }),
    ).toEqual({ ok: false, refusal: "annonce-unknown" });
  });

  it("garde son CV et son Annonce : ni l'un ni l'autre ne se supprime", () => {
    const stores = fresh();
    const annonceId = stores.annonces.insert(annonce);
    const cvId = cvFor(stores, annonceId, true);
    stores.candidatures.createForAnnonce({
      annonceId,
      cvId,
      status: "envoyee",
      sentAt: "2026-10-28",
    });

    expect(stores.candidatures.withCv(cvId)).toHaveLength(1);
    expect(stores.annonces.remove(annonceId)).toBe(false);
    // The database itself refuses: the Candidature refers to the CV.
    expect(() => stores.cvs.remove(cvId)).toThrow(/FOREIGN KEY/);
    expect(stores.cvs.get(cvId)).toBeDefined();
  });
});
