import { afterEach, describe, expect, it } from "vitest";
import { openCandidatureStore, parisToday } from "@/corpus/candidature-store";
import { openCvStore } from "@/corpus/cv-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

/** A database of its own for each test, with a CV frozen or still a draft. */
const fresh = (frozen: boolean) => {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  const db = corpus.connection();
  const cvId = openCvStore(db).start(
    { kind: "cible", cible: { title: "Développeuse", keywords: [] } },
    "Développeuse",
  );
  db.prepare("UPDATE cvs SET generation = 'done', status = ? WHERE id = ?").run(
    frozen ? "frozen" : "draft",
    cvId,
  );
  return { candidatures: openCandidatureStore(db), cvId };
};

describe("une Candidature sans Annonce (ticket 06)", () => {
  it("spontanée : son entreprise et son poste tapés, son Journal daté", () => {
    const { candidatures, cvId } = fresh(true);

    const created = candidatures.createDirect({
      type: "spontanee",
      recipient: "Acme",
      title: "Développeuse React",
      cvId,
      status: "envoyee",
      sentAt: "2026-10-30",
    });

    if (!created.ok) throw new Error(created.refusal);
    expect(candidatures.get(created.id)).toMatchObject({
      type: "spontanee",
      recipient: "Acme",
      title: "Développeuse React",
      status: "envoyee",
      sentAt: "2026-10-30",
      cv: { id: cvId, frozen: true },
    });
    expect(candidatures.get(created.id)?.annonceId).toBeUndefined();
    expect(
      candidatures.journal(created.id).map((event) => [event.type, event.data]),
    ).toEqual([
      ["created", { type: "spontanee" }],
      ["cv-attached", { cv: cvId }],
      ["status", { from: null, to: "envoyee" }],
    ]);
  });

  it("Transmission : sans poste ni CV, à envoyer aujourd'hui", () => {
    const { candidatures } = fresh(true);

    const created = candidatures.createDirect({
      type: "transmission",
      recipient: "France Travail",
      status: "a-envoyer",
    });

    if (!created.ok) throw new Error(created.refusal);
    const row = candidatures.get(created.id);
    expect(row).toMatchObject({
      type: "transmission",
      recipient: "France Travail",
      status: "a-envoyer",
      statusAt: parisToday(),
    });
    expect(row?.title).toBeUndefined();
    expect(row?.cv).toBeUndefined();
  });

  it("envoyée, refuse un brouillon ou un CV inconnu, et n'écrit rien", () => {
    const { candidatures, cvId } = fresh(false);

    expect(
      candidatures.createDirect({
        type: "spontanee",
        recipient: "Acme",
        cvId,
        status: "envoyee",
        sentAt: "2026-10-30",
      }),
    ).toEqual({ ok: false, refusal: "cv-draft" });
    expect(
      candidatures.createDirect({
        type: "spontanee",
        recipient: "Acme",
        cvId: 999,
        status: "a-envoyer",
      }),
    ).toEqual({ ok: false, refusal: "cv-unknown" });
    expect(candidatures.list()).toEqual([]);
  });
});
