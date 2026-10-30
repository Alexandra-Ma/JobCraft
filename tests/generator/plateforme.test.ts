import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore, openCorpusStore } from "@/corpus/store";
import type { Annonce } from "@/generator/cv";
import { generateCv } from "@/generator/generate";
import { firstPlateformes, plateformeOf } from "@/generator/plateforme";
import { demoProvider } from "@/generator/provider";
import { fixtureCorpus } from "../fixtures/corpus";

const corpus = () => corpusStore().readComplete();
const store = () => openCvStore(corpusStore().connection());

const annonce = (fields: Partial<Annonce>): Annonce => ({
  text: "Développeuse React",
  extraction: "pasted",
  title: "Développeuse React",
  keywords: [],
  ...fields,
});

const generate = (fields: Partial<Annonce>) =>
  generateCv(
    corpus(),
    { kind: "annonce", annonce: annonce(fields) },
    demoProvider,
    store(),
  );

describe("Reconnaître la Plateforme d'un lien", () => {
  const plateformes = firstPlateformes;

  it("par son domaine, sous-domaines et www compris", () => {
    for (const [link, name] of [
      ["https://www.linkedin.com/jobs/view/42", "LinkedIn"],
      ["https://fr.linkedin.com/jobs/view/42", "LinkedIn"],
      ["https://fr.indeed.com/viewjob?jk=1", "Indeed"],
      ["https://candidat.francetravail.fr/offres/1", "France Travail"],
      [
        "https://www.welcometothejungle.com/fr/companies/x/jobs/y",
        "Welcome to the Jungle",
      ],
    ]) {
      expect(plateformeOf(plateformes, link)?.name, link).toBe(name);
    }
  });

  it("rien pour un site inconnu, un domaine qui ne fait que ressembler, ou ce qui n'est pas un lien web", () => {
    for (const link of [
      "https://emplois.example/offre",
      "https://notlinkedin.com/jobs",
      "ftp://linkedin.com/x",
      "pas un lien",
    ]) {
      expect(plateformeOf(plateformes, link), link).toBeUndefined();
    }
  });
});

describe("Plateformes des Annonces", () => {
  it("la liste commence par les plateformes courantes", () => {
    const names = store()
      .plateformes()
      .map((plateforme) => plateforme.name);

    expect(names).toEqual(
      expect.arrayContaining(firstPlateformes.map((p) => p.name)),
    );
  });

  it("un nom nouveau crée la Plateforme, qui retient le domaine de son lien", async () => {
    const id = await generate({
      url: "https://www.collective.work/job/42",
      plateforme: "Collective.work",
    });

    expect(store().get(id)?.source).toMatchObject({
      annonce: { plateforme: "Collective.work" },
    });
    expect(
      plateformeOf(store().plateformes(), "https://collective.work/job/7")
        ?.name,
    ).toBe("Collective.work");
  });

  it("un nom connu, quelle que soit sa casse, ne crée pas de doublon", async () => {
    const before = store().plateformes().length;

    const id = await generate({ plateforme: "linkedin" });

    expect(store().plateformes()).toHaveLength(before);
    expect(store().get(id)?.source).toMatchObject({
      annonce: { plateforme: "LinkedIn" },
    });
  });

  it("un lien d'une autre Plateforme connue ne lui est pas attribué", async () => {
    await generate({
      url: "https://fr.indeed.com/viewjob?jk=1",
      plateforme: "Jobteaser",
    });

    const jobteaser = store()
      .plateformes()
      .find((plateforme) => plateforme.name === "Jobteaser");
    expect(jobteaser?.domains).toEqual([]);
  });

  it("une Annonce sans Plateforme reste possible", async () => {
    const id = await generate({});

    expect(store().get(id)?.source).toMatchObject({ kind: "annonce" });
    expect(store().get(id)?.source).not.toHaveProperty("annonce.plateforme");
  });

  it("la migration rattache les Annonces déjà enregistrées d'après leur lien, et se rejoue sans doublon", () => {
    const dir = mkdtempSync(join(tmpdir(), "plateformes-"));
    try {
      const path = join(dir, "cv.db");
      const first = openCorpusStore(path);
      first.seed(fixtureCorpus);
      first.close();
      // As before ticket 12: Annonces without Plateforme.
      const raw = new DatabaseSync(path);
      raw.exec(`
        INSERT INTO annonces (text, url, extraction, title, created_at)
          VALUES ('Offre', 'https://fr.linkedin.com/jobs/view/1', 'pasted', 'Dev', '2026-10-30'),
                 ('Offre', NULL, 'pasted', 'Dev', '2026-10-30');
        UPDATE annonces SET plateforme_id = NULL;
        PRAGMA user_version = 5;
      `);
      raw.close();

      const reopened = openCorpusStore(path);
      const db = reopened.connection();
      const linked = db
        .prepare(
          "SELECT plateformes.name AS name FROM annonces LEFT JOIN plateformes ON plateformes.id = annonces.plateforme_id ORDER BY annonces.id",
        )
        .all()
        .map((row) => row.name);
      const count = db.prepare("SELECT count(*) AS n FROM plateformes").get();
      reopened.close();

      expect(linked).toEqual(["LinkedIn", null]);
      expect(count).toEqual({ n: firstPlateformes.length });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
