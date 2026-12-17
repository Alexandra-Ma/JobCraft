import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { linkKey, openAnnonceStore } from "@/corpus/annonce-store";
import { openCvStore } from "@/corpus/cv-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";
import type { Annonce } from "@/generator/cv";
import { fixtureCorpus } from "../fixtures/corpus";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

/** A database of its own for each test. */
const fresh = () => {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  return {
    annonces: openAnnonceStore(corpus.connection()),
    cvs: openCvStore(corpus.connection()),
  };
};

const annonce = (fields: Partial<Annonce> = {}): Annonce => ({
  text: "Développeuse React chez Acme. React, TypeScript.",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Acme",
  keywords: ["React"],
  ...fields,
});

describe("une Annonce ajoutée seule", () => {
  it("est à traiter, sans CV", () => {
    const { annonces } = fresh();

    const id = annonces.insert(annonce({ plateforme: "LinkedIn" }));

    expect(annonces.get(id)).toMatchObject({
      status: "a-traiter",
      cvs: [],
      annonce: { plateforme: "LinkedIn", title: "Développeuse React" },
    });
  });

  it("liste les Annonces de la dernière ajoutée à la plus ancienne, avec leurs CV", () => {
    const { annonces, cvs } = fresh();
    const first = annonces.insert(annonce({ title: "Première" }));
    const cvId = cvs.start(
      { kind: "annonce", annonce: annonce({ title: "Seconde" }) },
      "Acme · Seconde",
    );

    const list = annonces.list();

    expect(list.map((row) => row.annonce.title)).toEqual([
      "Seconde",
      "Première",
    ]);
    expect(list[0]?.cvs).toEqual([{ id: cvId, name: "Acme · Seconde" }]);
    expect(list[1]?.id).toBe(first);
  });
});

describe("les doublons (ADR 0009)", () => {
  it("retrouve une Annonce par son lien, à l'ancre et à la barre finale près", () => {
    const { annonces } = fresh();
    const id = annonces.insert(
      annonce({ url: "https://www.example.com/offres/42/" }),
    );

    expect(
      annonces.withLink("https://www.example.com/offres/42#postuler")?.id,
    ).toBe(id);
    expect(
      annonces.withLink("https://www.example.com/offres/43"),
    ).toBeUndefined();
    expect(linkKey("pas un lien")).toBeUndefined();
  });

  it("distingue la même offre sur la même Plateforme d'une offre vue ailleurs", () => {
    const { annonces } = fresh();
    const linkedin = annonces.insert(annonce({ plateforme: "LinkedIn" }));
    const wttj = annonces.insert(
      annonce({ plateforme: "Welcome to the Jungle" }),
    );
    annonces.insert(annonce({ title: "Autre poste", plateforme: "LinkedIn" }));

    const similar = annonces.similar(
      annonce({ title: " développeuse react ", plateforme: "linkedin" }),
    );

    expect(similar.samePlateforme.map((row) => row.id)).toEqual([linkedin]);
    expect(similar.otherPlateforme.map((row) => row.id)).toEqual([wttj]);
  });

  it("ne rapproche pas deux Annonces sans entreprise, et s'exclut elle-même", () => {
    const { annonces } = fresh();
    const { company: _, ...withoutCompany } = annonce();
    annonces.insert(withoutCompany);
    const id = annonces.insert(annonce());

    expect(annonces.similar(withoutCompany).samePlateforme).toEqual([]);
    expect(annonces.similar(annonce(), id).samePlateforme).toEqual([]);
  });
});

describe("corriger une Annonce", () => {
  it("remplace le texte et vide ses mots-clés (ADR 0015)", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce({ extraction: "json-ld" }));

    annonces.update(id, {
      title: "Développeuse React",
      text: "L'offre entière.",
    });

    expect(annonces.get(id)?.annonce).toMatchObject({
      text: "L'offre entière.",
      keywords: [],
      extraction: "json-ld",
    });
  });

  it("garde les mots-clés quand le texte envoyé est le même, aux sauts de ligne près", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce({ text: "Une ligne.\r\nUne autre." }));

    annonces.update(id, {
      title: "Autre poste",
      text: "Une ligne.\nUne autre.",
    });

    expect(annonces.get(id)?.annonce).toMatchObject({
      title: "Autre poste",
      keywords: ["React"],
    });
  });

  it("change le poste, l'entreprise, le lien, la Plateforme et la date, sans texte donné", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce({ plateforme: "LinkedIn" }));

    annonces.update(id, {
      title: "Développeuse front",
      url: "https://jobs.acme.example/12",
      plateforme: "Site d'Acme",
      postedAt: "2026-10-20",
    });

    const row = annonces.get(id);
    expect(row?.annonce).toEqual({
      ...annonce(),
      company: undefined,
      title: "Développeuse front",
      url: "https://jobs.acme.example/12",
      plateforme: "Site d'Acme",
      postedAt: "2026-10-20",
    });
    expect(row?.annonce.text).toBe(annonce().text);
    expect(
      annonces.plateformes().map((plateforme) => plateforme.name),
    ).toContain("Site d'Acme");
  });
});

describe("la migration du statut", () => {
  it("rend à traiter les Annonces déjà enregistrées, depuis leur ajout", () => {
    const dir = mkdtempSync(join(tmpdir(), "annonces-"));
    try {
      const path = join(dir, "cv.db");
      const first = openCorpusStore(path);
      first.seed(fixtureCorpus);
      first.close();
      // As before ticket 02 of step 3: no status.
      const raw = new DatabaseSync(path);
      raw.exec(`
        ALTER TABLE annonces DROP COLUMN status;
        ALTER TABLE annonces DROP COLUMN status_at;
        INSERT INTO annonces (text, extraction, title, created_at)
          VALUES ('Offre', 'pasted', 'Dev', '2026-10-30T08:00:00.000Z');
        PRAGMA user_version = 7;
      `);
      raw.close();

      const reopened = openCorpusStore(path);
      opened.push(reopened);
      const [row] = openAnnonceStore(reopened.connection()).list();

      expect(row).toMatchObject({
        status: "a-traiter",
        statusAt: "2026-10-30T08:00:00.000Z",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("trier une Annonce (ADR 0009)", () => {
  it("l'écarte, la reprend, puis la déclare expirée, en datant chaque changement", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());
    const db = opened.at(-1)?.connection();
    db?.prepare(
      "UPDATE annonces SET status_at = '2026-01-01' WHERE id = ?",
    ).run(id);

    expect(annonces.setStatus(id, "ecartee")).toBe(true);
    expect(annonces.get(id)?.status).toBe("ecartee");
    expect(annonces.get(id)?.statusAt).not.toBe("2026-01-01");
    expect(annonces.setStatus(id, "a-traiter")).toBe(true);
    expect(annonces.setStatus(id, "expiree")).toBe(true);
    expect(annonces.get(id)?.status).toBe("expiree");
  });

  it("déclare non retenue une Annonce écartée", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());
    annonces.setStatus(id, "ecartee");

    expect(annonces.setStatus(id, "non-retenue")).toBe(true);
  });

  it("garde le Motif d'une Annonce écartée, remplacé quand elle n'est pas retenue", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());

    annonces.setStatus(id, "ecartee", "  Trop loin de Lyon ");
    expect(annonces.get(id)?.statusReason).toBe("Trop loin de Lyon");

    annonces.setStatus(id, "non-retenue");
    expect(annonces.get(id)?.statusReason).toBeUndefined();
  });

  it("efface le Motif d'une Annonce reprise, et n'en donne pas à une Annonce expirée", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());
    annonces.setStatus(id, "ecartee", "Salaire");

    annonces.setStatus(id, "a-traiter");
    expect(annonces.get(id)?.statusReason).toBeUndefined();

    annonces.setStatus(id, "expiree", "Fermée");
    expect(annonces.get(id)?.statusReason).toBeUndefined();
  });

  it("corrige ou retire le Motif sans toucher à la date du statut, même non retenue", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());
    annonces.setStatus(id, "non-retenue");
    const since = annonces.get(id)?.statusAt;

    expect(annonces.setStatusReason(id, "Pas de télétravail")).toBe(true);
    expect(annonces.get(id)).toMatchObject({
      statusReason: "Pas de télétravail",
      statusAt: since,
    });

    expect(annonces.setStatusReason(id)).toBe(true);
    expect(annonces.get(id)?.statusReason).toBeUndefined();
  });

  it("ne donne pas de Motif à une Annonce à traiter", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());

    expect(annonces.setStatusReason(id, "Sans objet")).toBe(false);
    expect(annonces.get(id)?.statusReason).toBeUndefined();
  });

  it("ne sort jamais d'un statut mort", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());
    annonces.setStatus(id, "non-retenue");

    for (const status of ["a-traiter", "ecartee", "expiree"] as const) {
      expect(annonces.setStatus(id, status), status).toBe(false);
    }
    expect(annonces.get(id)?.status).toBe("non-retenue");
  });

  it("ne la retient jamais à la main : la Candidature s'en charge", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());

    expect(annonces.setStatus(id, "retenue")).toBe(false);
    expect(annonces.setStatus(id, "a-traiter")).toBe(false);
    expect(annonces.setStatus(9999, "ecartee")).toBe(false);
    expect(annonces.get(id)?.status).toBe("a-traiter");
  });
});

describe("supprimer une Annonce", () => {
  it("la supprime quand rien n'y renvoie", () => {
    const { annonces } = fresh();
    const id = annonces.insert(annonce());

    expect(annonces.remove(id)).toBe(true);
    expect(annonces.get(id)).toBeUndefined();
  });

  it("refuse tant qu'un CV y renvoie", () => {
    const { annonces, cvs } = fresh();
    cvs.start(
      { kind: "annonce", annonce: annonce() },
      "Acme · Développeuse React",
    );
    const [row] = annonces.list();
    if (!row) throw new Error("No Annonce saved.");

    expect(annonces.remove(row.id)).toBe(false);
    expect(annonces.get(row.id)?.cvs).toHaveLength(1);
  });
});
