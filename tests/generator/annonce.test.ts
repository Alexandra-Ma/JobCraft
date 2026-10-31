import { describe, expect, it } from "vitest";
import { openAnnonceStore } from "@/corpus/annonce-store";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { analyzeAnnonce } from "@/generator/annonce-analysis";
import type { Annonce, CvSource } from "@/generator/cv";
import { generateCv } from "@/generator/generate";
import { demoProvider, scriptedProvider } from "@/generator/provider";

const corpus = () => corpusStore().readComplete();
const store = () => openCvStore(corpusStore().connection());
const annonces = () => openAnnonceStore(corpusStore().connection());

const annonce: Annonce = {
  text: "Développeuse React\nEntreprise : Malt\nCompétences : React, Kubernetes",
  url: "https://emplois.example/offre/42",
  extraction: "pasted",
  title: "Développeuse React",
  company: "Malt",
  keywords: ["React", "Kubernetes"],
  postedAt: "2026-10-12",
};
const source: CvSource = { kind: "annonce", annonce };

describe("Analyse d'une Annonce", () => {
  it("relève le poste, l'entreprise, une date valide et les mots-clés sans doublon", async () => {
    const { provider, requests } = scriptedProvider([
      {
        title: " Développeuse React ",
        company: "",
        postedAt: "la semaine dernière",
        keywords: ["React", " react", "TypeScript", ""],
      },
    ]);

    const detected = await analyzeAnnonce(annonce.text, provider);

    expect(detected).toEqual({
      title: "Développeuse React",
      keywords: ["React", "TypeScript"],
    });
    expect(requests[0]?.content).toContain("Compétences : React, Kubernetes");
  });

  it("réessaie une fois une sortie invalide, puis échoue", async () => {
    const valid = {
      title: "Développeuse React",
      company: "Malt",
      postedAt: "2026-10-12",
      keywords: [],
    };
    const retried = scriptedProvider([{ title: 3 }, valid]);
    expect(await analyzeAnnonce("…", retried.provider)).toMatchObject({
      company: "Malt",
      postedAt: "2026-10-12",
    });
    expect(retried.requests[1]?.previousError).toBeDefined();

    const invalid = scriptedProvider([{}, {}]).provider;
    await expect(analyzeAnnonce("…", invalid)).rejects.toThrow();
  });

  it("sans LLM, le fournisseur de démonstration lit la première ligne et les libellés", async () => {
    expect(await analyzeAnnonce(annonce.text, demoProvider)).toEqual({
      title: "Développeuse React",
      company: "Malt",
      keywords: ["React", "Kubernetes"],
    });
  });
});

describe("CV d'une Annonce", () => {
  it("garde l'Annonce avec le CV, l'envoie au fournisseur et fait porter le rapport sur ses mots-clés", async () => {
    const { provider, requests } = scriptedProvider([
      {
        title: corpus().profile.title.fr,
        summary: { text: "Profil.", facts: ["profile/summary"] },
        experiences: [],
        skills: ["react"],
        education: [],
        keywords: [{ term: "React", facts: ["skills/react"] }],
      },
    ]);

    const id = await generateCv(corpus(), source, provider, store());

    const cv = store().get(id);
    expect(cv).toMatchObject({ name: "Malt · Développeuse React", source });
    expect(cv?.report?.gaps).toEqual(["Kubernetes"]);
    expect(requests[0]?.content).toContain("# L'Annonce");
    expect(requests[0]?.content).toContain("Compétences : React, Kubernetes");
  });

  it("une Annonce sans date ni lien ni entreprise se relit telle quelle", async () => {
    const bare: Annonce = {
      text: "Développeuse React",
      extraction: "pasted",
      title: "Développeuse React",
      keywords: [],
    };

    const id = await generateCv(
      corpus(),
      { kind: "annonce", annonce: bare },
      demoProvider,
      store(),
    );

    expect(store().get(id)?.source).toEqual({ kind: "annonce", annonce: bare });
  });

  it("supprimer le CV garde son Annonce, à traiter dans la liste (ADR 0009)", async () => {
    const id = await generateCv(corpus(), source, demoProvider, store());
    const annonceId = store().get(id)?.annonceId;
    if (annonceId === undefined) throw new Error("No Annonce saved.");

    store().remove(id);

    expect(store().get(id)).toBeUndefined();
    expect(annonces().get(annonceId)).toMatchObject({
      status: "a-traiter",
      cvs: [],
    });
  });
});

describe("CV d'une Annonce enregistrée", () => {
  it("deux CV renvoient à la même Annonce, sans la copier", () => {
    const annonceId = annonces().insert(annonce);
    const count = annonces().list().length;

    const first = store().start(source, "Premier", annonceId);
    const second = store().start(source, "Second", annonceId);

    expect(annonces().list()).toHaveLength(count);
    expect(store().get(first)?.annonceId).toBe(annonceId);
    expect(store().get(second)?.source).toEqual(source);
    expect(annonces().get(annonceId)?.cvs).toEqual([
      { id: first, name: "Premier" },
      { id: second, name: "Second" },
    ]);
  });

  it("l'Annonce reste après la suppression de tous ses CV", () => {
    const annonceId = annonces().insert(annonce);
    const first = store().start(source, "Premier", annonceId);
    const second = store().start(source, "Second", annonceId);

    store().remove(first);
    expect(annonces().get(annonceId)?.cvs).toEqual([
      { id: second, name: "Second" },
    ]);
    store().remove(second);

    expect(annonces().get(annonceId)).toMatchObject({ cvs: [], annonce });
  });
});
