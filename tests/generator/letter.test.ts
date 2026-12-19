import { describe, expect, it } from "vitest";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { coverTextStore } from "@/corpus/cover-text-store";
import { corpusStore } from "@/corpus/store";
import { runCoverGeneration } from "@/generator/cover-generate";
import { assembleCoverText } from "@/generator/cover-text";
import {
  annonceReference,
  letterFileName,
  letterHead,
  letterObject,
} from "@/generator/letter-layout";
import { passages, wordCount } from "@/generator/passages";
import { demoProvider } from "@/generator/provider";
import { renderLetterPdf } from "@/generator/render-letter-pdf";

const corpus = () => corpusStore().readComplete();
const fact = "experiences/elloha/missions/0";

describe("Texte d'une lettre", () => {
  it("signe du nom seul, après la formule de politesse : le téléphone est dans l'en-tête", () => {
    const { text } = assembleCoverText(
      corpus(),
      {
        paragraphs: [
          { origin: "formule", text: "Madame, Monsieur,", facts: [] },
          { origin: "parcours", text: "Une refonte.", facts: [fact] },
          {
            origin: "formule",
            text: "Veuillez agréer, Madame, Monsieur, mes salutations distinguées.",
            facts: [],
          },
        ],
      },
      { kind: "letter", annonce: true, precisions: "Leur produit." },
    );

    expect(text.split("\n\n")).toEqual([
      "Madame, Monsieur,",
      "Une refonte.",
      "Veuillez agréer, Madame, Monsieur, mes salutations distinguées.",
      corpus().profile.name,
    ]);
  });

  it("le Provider de démonstration écrit une lettre, avec un Passage sans Précisions", async () => {
    const annonceId = annonceStore().insert({
      text: "Développeuse React chez Acme.",
      extraction: "pasted",
      title: `Développeuse React ${Math.random()}`,
      company: "Acme",
      keywords: [],
    });
    const created = candidatureStore().createForAnnonce({
      annonceId,
      status: "a-envoyer",
    });
    if (!created.ok) throw new Error(created.refusal);
    coverTextStore().start(created.id, "letter");

    await runCoverGeneration(
      created.id,
      corpus(),
      {
        format: "letter",
        type: "annonce",
        annonce: { title: "Développeuse React", company: "Acme" },
        precisions: "",
      },
      demoProvider,
      coverTextStore(),
    );

    const letter = coverTextStore().get(created.id, "letter");
    expect(letter?.generation).toBe("done");
    expect(letter?.text.startsWith("Madame, Monsieur,")).toBe(true);
    expect(passages(letter?.text ?? "")).toHaveLength(1);
    expect(
      candidatureStore()
        .journal(created.id)
        .map((event) => event.type),
    ).toContain("letter-written");
    // The message of the same Candidature is another text.
    expect(coverTextStore().get(created.id, "message")).toBeUndefined();
  });

  it("compte les mots d'un texte", () => {
    expect(wordCount("")).toBe(0);
    expect(wordCount("  Madame,\n\nMonsieur,  bonjour ")).toBe(3);
  });
});

describe("En-tête d'une lettre", () => {
  const date = new Date("2026-12-19T10:00:00Z");

  it("donne les coordonnées du Profil, le destinataire, la ville et la date, l'objet", () => {
    const head = letterHead(
      corpus(),
      { type: "annonce", title: "Développeuse React", recipient: "Acme" },
      date,
    );

    expect(head.name).toBe(corpus().profile.name);
    expect(head.contacts[0]).toBe(corpus().contact.email);
    expect(head.recipient).toBe("Acme");
    expect(head.placeAndDate).toBe(
      `${corpus().profile.location.split(",")[0]}, le 19 décembre 2026`,
    );
    expect(head.object).toBe("Candidature au poste de Développeuse React");
  });

  it("s'adresse à l'Intermédiaire quand l'Annonce en a un", () => {
    const aim = {
      type: "annonce" as const,
      title: "Développeuse React",
      recipient: "Acme",
    };
    expect(
      letterHead(corpus(), { ...aim, intermediary: "Cabinet Dupont" }, date)
        .recipient,
    ).toBe("Cabinet Dupont");
    expect(letterHead(corpus(), aim, date).recipient).toBe("Acme");
  });

  it("reprend la référence de l'Annonce dans l'objet, quand elle en donne une", () => {
    expect(annonceReference("Poste à Lyon.\nRéf. : DEV-2026-12.")).toBe(
      "DEV-2026-12",
    );
    expect(annonceReference("Référence de l'offre : 204XKQ")).toBe("204XKQ");
    expect(annonceReference("Une référence dans son secteur.")).toBeUndefined();
    expect(annonceReference("Développeuse React chez Acme.")).toBeUndefined();
    expect(
      letterObject({
        type: "annonce",
        title: "Développeuse React",
        annonceText: "Réf : 2026/118",
      }),
    ).toBe("Candidature au poste de Développeuse React (réf. 2026/118)");
  });

  it("une Candidature spontanée le dit, avec le poste visé s'il y en a un", () => {
    expect(letterObject({ type: "spontanee", title: "Lead front" })).toBe(
      "Candidature spontanée, Lead front",
    );
    expect(letterObject({ type: "spontanee" })).toBe("Candidature spontanée");
  });

  it("nomme le fichier « Prenom_Nom_Lettre_Entreprise.pdf », nettoyé comme celui du CV", () => {
    expect(letterFileName("Zoé D'Été", "L'Atelier & Cie")).toBe(
      "Zoe_D_Ete_Lettre_L_Atelier_Cie.pdf",
    );
    expect(letterFileName("Zoé D'Été")).toBe("Zoe_D_Ete_Lettre.pdf");
  });
});

describe("PDF d'une lettre", () => {
  it("rend un PDF d'une page, par le code", async () => {
    const head = letterHead(corpus(), {
      type: "annonce",
      title: "Développeuse React",
      recipient: "Acme",
    });
    const pdf = await renderLetterPdf(
      head,
      `Madame, Monsieur,\n\n${"Une phrase de la lettre. ".repeat(60)}\n\nVeuillez agréer, Madame, Monsieur, mes salutations distinguées.\n\n${head.name}`,
    );

    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    // About 320 words: one page.
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  });
});
