import { afterEach, describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import {
  csvTemplate,
  parseCsv,
  parseDay,
  previewImport,
  runImport,
} from "@/corpus/candidature-import";
import { openCandidatureStore } from "@/corpus/candidature-store";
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
  };
};

const today = "2026-10-31";
const heading = csvTemplate().trim();
const csv = (...lines: string[]) => [heading, ...lines].join("\n");

describe("lire un CSV", () => {
  it("détecte « ; » ou « , », lit les guillemets, les retours à la ligne et ignore le BOM", () => {
    expect(parseCsv('﻿a;b\n"x;1";"dit ""oui""\nsur deux lignes"\r\n')).toEqual([
      ["a", "b"],
      ["x;1", 'dit "oui"\nsur deux lignes'],
    ]);
    expect(parseCsv("a,b\n1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("lit les dates AAAA-MM-JJ et JJ/MM/AAAA, et refuse un jour qui n'existe pas", () => {
    expect(parseDay("2026-03-07")).toBe("2026-03-07");
    expect(parseDay("7/3/2026")).toBe("2026-03-07");
    expect(parseDay("31/02/2026")).toBeUndefined();
    expect(parseDay("mars 2026")).toBeUndefined();
  });
});

describe("l'aperçu d'un import", () => {
  it("relève chaque ligne, et les erreurs ligne par ligne avec leur colonne", () => {
    const { db } = fresh();

    const preview = previewImport(
      db,
      csv(
        "Spontanée;Acme;Dev;;;;2026-10-01;envoyée;;",
        "Transmission;;;;;;2026-10-02;envoyée;;",
        "Annonce;Globex;;;;;;à envoyer;;",
        "Stage;Initech;Dev;;;;2026-10-03;refusée;2026-10-01;",
      ),
      today,
    );

    expect(preview.rows.map((row) => row.line)).toEqual([2]);
    expect(preview.errors).toEqual([
      {
        line: 3,
        field: "Destinataire",
        message: "Le destinataire est obligatoire.",
      },
      {
        line: 4,
        field: "Poste",
        message: "Le poste d'une réponse à une Annonce est obligatoire.",
      },
      {
        line: 5,
        field: "Type",
        message: "Annonce, Spontanée ou Transmission.",
      },
      {
        line: 5,
        field: "Date du statut",
        message: "La date du statut précède la date d'envoi.",
      },
    ]);
  });

  it("refuse une colonne inconnue ou l'absence du statut", () => {
    const { db } = fresh();

    expect(
      previewImport(db, "Type;Couleur\nSpontanée;bleu", today).errors,
    ).toEqual([
      {
        line: 1,
        field: "Couleur",
        message: "Colonne inconnue : voir le modèle.",
      },
      {
        line: 1,
        field: "Statut",
        message: "Colonne obligatoire absente : voir le modèle.",
      },
    ]);
  });

  it("signale et ignore les doublons, du fichier comme du Backoffice", () => {
    const { db } = fresh();
    runImport(db, csv("Spontanée;Acme;Dev;;;;2026-10-01;envoyée;;"), today);

    const preview = previewImport(
      db,
      csv(
        "Spontanée;ACME;dev;;;;01/10/2026;envoyée;;",
        "Spontanée;Hooli;Dev;;;;2026-10-05;envoyée;;",
        "Spontanée;Hooli;Dev;;;;2026-10-05;relancée;2026-10-09;",
      ),
      today,
    );

    expect(preview.duplicates).toEqual([
      { line: 2, label: "dev · ACME" },
      { line: 4, label: "Dev · Hooli" },
    ]);
    expect(preview.rows.map((row) => row.line)).toEqual([3]);
  });
});

describe("importer", () => {
  it("laisse donner un texte à l'Annonce importée, qui devient un texte collé (ADR 0015)", () => {
    const { db, annonces, candidatures } = fresh();
    runImport(
      db,
      csv(
        "Annonce;Doctolib;Dev React;https://jobs.example/1;LinkedIn;2026-09-20;2026-09-25;envoyée;2026-09-25;",
      ),
      today,
    );
    const id = candidatures.list()[0]?.annonceId ?? 0;

    annonces.update(id, { title: "Dev React", text: "L'offre entière." });

    expect(annonces.get(id)).toMatchObject({
      archived: true,
      annonce: { text: "L'offre entière.", extraction: "pasted" },
    });
  });

  it("crée les Annonces retenues, sans texte, et date le Journal d'après le fichier", () => {
    const { db, annonces, candidatures } = fresh();

    const done = runImport(
      db,
      csv(
        "Annonce;Doctolib;Dev React;https://jobs.example/1;LinkedIn;2026-09-20;2026-09-25;entretien;2026-10-10;Appel RH",
      ),
      today,
    );

    expect(done).toEqual({ ok: true, count: 1 });
    const [candidature] = candidatures.list();
    expect(candidature).toMatchObject({
      type: "annonce",
      title: "Dev React",
      recipient: "Doctolib",
      status: "entretien",
      statusAt: "2026-10-10",
      sentAt: "2026-09-25",
      notes: "Appel RH",
    });
    const annonce = annonces.get(candidature?.annonceId ?? 0);
    expect(annonce).toMatchObject({
      archived: false,
      status: "retenue",
      annonce: {
        text: "",
        url: "https://jobs.example/1",
        plateforme: "LinkedIn",
        postedAt: "2026-09-20",
      },
    });
    expect(
      candidatures
        .journal(candidature?.id ?? 0)
        .map((event) => [event.type, event.data, event.declaredAt]),
    ).toEqual([
      ["imported", { type: "annonce" }, today],
      ["status", { from: null, to: "envoyee" }, "2026-09-25"],
      ["status", { from: "envoyee", to: "entretien" }, "2026-10-10"],
    ]);
  });

  it("une relance est une relance, et un lien déjà connu reprend son Annonce", () => {
    const { db, annonces, candidatures } = fresh();
    const saved = annonces.insert({
      text: "Le texte collé",
      url: "https://jobs.example/2",
      extraction: "pasted",
      title: "Dev Vue",
      company: "Qonto",
      keywords: [],
    });

    runImport(
      db,
      csv(
        "Annonce;;;https://jobs.example/2/;;;2026-10-01;relancée;2026-10-08;",
      ),
      today,
    );

    const [candidature] = candidatures.list();
    expect(candidature).toMatchObject({
      annonceId: saved,
      title: "Dev Vue",
      recipient: "Qonto",
    });
    expect(annonces.get(saved)).toMatchObject({
      archived: true,
      status: "retenue",
    });
    expect(
      candidatures.journal(candidature?.id ?? 0).map((event) => event.type),
    ).toEqual(["imported", "status", "relance"]);
  });

  it("n'écrit rien tant qu'une ligne est en erreur", () => {
    const { db, annonces, candidatures } = fresh();

    const done = runImport(
      db,
      csv(
        "Annonce;Doctolib;Dev;https://jobs.example/3;;;2026-10-01;envoyée;;",
        "Spontanée;Acme;Dev;;;;hier;envoyée;;",
      ),
      today,
    );

    expect(done.ok).toBe(false);
    expect(candidatures.list()).toEqual([]);
    expect(annonces.list()).toEqual([]);
  });

  it("refuse le lien d'une Annonce qui a déjà sa Candidature, ou répété dans le fichier", () => {
    const { db } = fresh();
    runImport(
      db,
      csv("Annonce;A;Dev;https://jobs.example/4;;;2026-10-01;envoyée;;"),
      today,
    );

    const preview = previewImport(
      db,
      csv(
        "Annonce;A;Dev;https://jobs.example/4;;;2026-10-02;envoyée;;",
        "Annonce;B;Ops;https://jobs.example/5;;;2026-10-02;envoyée;;",
        "Annonce;C;QA;https://jobs.example/5;;;2026-10-03;envoyée;;",
      ),
      today,
    );

    expect(preview.errors).toEqual([
      {
        line: 2,
        field: "Lien",
        message: "L'Annonce de ce lien a déjà sa Candidature.",
      },
      {
        line: 4,
        field: "Lien",
        message: "Ce lien est déjà celui de la ligne 3.",
      },
    ]);
  });
});
