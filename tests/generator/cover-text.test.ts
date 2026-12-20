import { describe, expect, it } from "vitest";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { coverTextStore } from "@/corpus/cover-text-store";
import { corpusStore } from "@/corpus/store";
import { runCoverGeneration } from "@/generator/cover-generate";
import { buildCoverPrompt, type CoverMaterial } from "@/generator/cover-prompt";
import {
  assembleCoverText,
  type CoverDraft,
  type CoverSources,
} from "@/generator/cover-text";
import { passages, splitAtPassages } from "@/generator/passages";
import { demoProvider, scriptedProvider } from "@/generator/provider";

const corpus = () => corpusStore().readComplete();
const fact = "experiences/elloha/missions/0";

const sources: CoverSources = {
  kind: "message",
  annonce: true,
  precisions: "Leur refonte en React m'intéresse.",
};

const draft = (
  paragraphs: Partial<CoverDraft["paragraphs"][number]>[],
): CoverDraft => ({
  paragraphs: paragraphs.map((paragraph) => ({
    origin: "formule",
    text: "",
    facts: [],
    ...paragraph,
  })),
});

const full = draft([
  { text: "Bonjour," },
  { origin: "annonce", text: "Votre offre de Développeuse React m'intéresse." },
  { origin: "parcours", text: "J'ai mené une refonte.", facts: [fact] },
  { origin: "precisions", text: "Votre refonte en React me motive." },
  { text: "Cordialement," },
]);

/** The signature the code adds: the name of the Profil, its phone if it has one. */
const signature = () =>
  [corpus().profile.name, corpus().contact.phone].filter(Boolean).join("\n");

describe("Passages à compléter", () => {
  it("relève les Passages d'un texte, tels qu'écrits", () => {
    expect(
      passages("Bonjour, [À compléter : pourquoi] puis [À compléter : qui]."),
    ).toEqual(["[À compléter : pourquoi]", "[À compléter : qui]"]);
    expect(passages("Un texte [entre crochets] sans Passage.")).toEqual([]);
  });

  it("découpe un texte à ses Passages, pour les montrer à part", () => {
    expect(splitAtPassages("Avant [À compléter : quoi] après")).toEqual([
      { text: "Avant ", passage: false },
      { text: "[À compléter : quoi]", passage: true },
      { text: " après", passage: false },
    ]);
  });
});

describe("Garde-fou d'un texte (ADR 0017)", () => {
  it("assemble les paragraphes et signe du nom et du téléphone du Profil", () => {
    const { text, report } = assembleCoverText(corpus(), full, sources);

    expect(text).toBe(
      [
        "Bonjour,",
        "Votre offre de Développeuse React m'intéresse.",
        "J'ai mené une refonte.",
        "Votre refonte en React me motive.",
        `Cordialement,\n${signature()}`,
      ].join("\n\n"),
    );
    expect(report).toEqual({
      facts: [{ text: "J'ai mené une refonte.", facts: [fact] }],
      removed: [],
    });
  });

  it("retire un paragraphe sur le parcours qui ne cite aucun Fait du Corpus", () => {
    const { text, report } = assembleCoverText(
      corpus(),
      draft([
        { origin: "parcours", text: "J'ai dirigé 40 personnes.", facts: [] },
        {
          origin: "parcours",
          text: "Dix ans de Rust.",
          facts: ["experiences/inconnue/missions/9"],
        },
        { origin: "parcours", text: "Une refonte.", facts: [fact, "faux/1"] },
      ]),
      sources,
    );

    expect(text).not.toContain("40 personnes");
    expect(text).not.toContain("Rust");
    expect(report.removed).toEqual([
      "J'ai dirigé 40 personnes.",
      "Dix ans de Rust.",
    ]);
    // An unknown path among known ones goes; the paragraph stays.
    expect(report.facts).toEqual([{ text: "Une refonte.", facts: [fact] }]);
  });

  it("sans Précisions, ce qui prétend en venir devient un Passage à compléter", () => {
    const { text } = assembleCoverText(corpus(), full, {
      ...sources,
      precisions: "  ",
    });

    expect(text).not.toContain("me motive");
    expect(passages(text)).toEqual([
      "[À compléter : votre motivation pour ce poste et cette entreprise]",
    ]);
  });

  it("via un Intermédiaire, sans Précisions, aucun Passage ne demande pourquoi cette entreprise", () => {
    const { text, report } = assembleCoverText(corpus(), full, {
      ...sources,
      precisions: "",
      viaIntermediary: true,
    });

    expect(passages(text)).toEqual([]);
    // What claimed to come from the Précisions goes: there are none.
    expect(text).not.toContain("me motive");
    expect(report.removed).toContain("Votre refonte en React me motive.");
  });

  it("via un Intermédiaire, les Précisions gardent leur paragraphe", () => {
    const { text } = assembleCoverText(corpus(), full, {
      ...sources,
      viaIntermediary: true,
    });

    expect(text).toContain("Votre refonte en React me motive.");
  });

  it("sans Précisions ni Passage proposé, la motivation est ajoutée en Passage avant la formule finale", () => {
    const { text } = assembleCoverText(
      corpus(),
      draft([
        { text: "Bonjour," },
        { origin: "parcours", text: "Une refonte.", facts: [fact] },
        { text: "Cordialement," },
      ]),
      { ...sources, precisions: "" },
    );

    expect(text.split("\n\n")).toEqual([
      "Bonjour,",
      "Une refonte.",
      "[À compléter : votre motivation pour ce poste et cette entreprise]",
      `Cordialement,\n${signature()}`,
    ]);
  });

  it("sans texte d'Annonce, ce qui prétend en venir est retiré", () => {
    const { text, report } = assembleCoverText(corpus(), full, {
      ...sources,
      annonce: false,
    });

    expect(text).not.toContain("Votre offre");
    expect(report.removed).toEqual([
      "Votre offre de Développeuse React m'intéresse.",
    ]);
  });

  it("écrit un Passage proposé entre crochets, une seule fois", () => {
    const { text } = assembleCoverText(
      corpus(),
      draft([
        { origin: "passage", text: "pourquoi cette entreprise" },
        { origin: "passage", text: "[À compléter : à qui écrire]" },
      ]),
      sources,
    );

    expect(passages(text)).toEqual([
      "[À compléter : pourquoi cette entreprise]",
      "[À compléter : à qui écrire]",
    ]);
  });

  it("au-delà de trois Passages, un seul nomme tout ce qui manque", () => {
    const { text } = assembleCoverText(
      corpus(),
      draft([
        { text: "Bonjour," },
        { origin: "passage", text: "un" },
        { origin: "parcours", text: "Une refonte.", facts: [fact] },
        { origin: "passage", text: "deux" },
        { origin: "passage", text: "trois" },
        { origin: "passage", text: "quatre" },
        { text: "Cordialement," },
      ]),
      sources,
    );

    expect(text.split("\n\n")).toEqual([
      "Bonjour,",
      "[À compléter : un ; deux ; trois ; quatre]",
      "Une refonte.",
      `Cordialement,\n${signature()}`,
    ]);
  });

  it("retire la signature que le Provider aurait écrite : c'est le code qui signe", () => {
    const { text } = assembleCoverText(
      corpus(),
      draft([
        { origin: "parcours", text: "Une refonte.", facts: [fact] },
        { text: "Cordialement," },
        { text: corpus().profile.name },
      ]),
      sources,
    );

    expect(text.split(corpus().profile.name)).toHaveLength(2);
    expect(text.endsWith(signature())).toBe(true);
  });
});

const material: CoverMaterial = {
  format: "message",
  type: "annonce",
  title: "Développeuse React",
  recipient: "Acme",
  annonce: {
    title: "Développeuse React",
    company: "Acme",
    text: "Développeuse React chez Acme.",
  },
  precisions: "Écrire à Mme Durand.",
};

describe("Prompt d'un texte", () => {
  it("donne les règles de rédaction, le Corpus par Faits et la Candidature", () => {
    const prompt = buildCoverPrompt(corpus(), material);

    expect(prompt.system).toContain("Règle absolue : rien n'est inventé");
    expect(prompt.system).toContain("Message d'accompagnement");
    expect(prompt.system).toContain("N'écris pas la signature");
    expect(prompt.context).toContain(fact);
    expect(prompt.content).toContain("Développeuse React chez Acme.");
    expect(prompt.content).toContain("Écrire à Mme Durand.");
    // An instruction for one version goes with the Candidature, said to be one.
    expect(prompt.content).not.toContain("instruction");
    expect(
      buildCoverPrompt(corpus(), { ...material, instruction: "Plus courte." })
        .content,
    ).toContain('"instruction":"Plus courte."');
    expect(prompt.system).toContain("jamais une source de faits");
    // The private phone is the code's to add: it never goes to the Provider.
    const phone = corpus().contact.phone;
    if (phone) expect(JSON.stringify(prompt)).not.toContain(phone);
  });

  it("ajoute les Consignes de rédaction et les Lettres modèles après les règles, comme forme et non comme contenu", () => {
    const { system } = buildCoverPrompt(corpus(), material, {
      instructions: "Jamais « dynamique ».",
      models: ["Madame, Monsieur,\n\nUne lettre à moi.", "  "],
    });

    const rules = system.indexOf("Règle absolue : rien n'est inventé");
    const voice = system.indexOf("## Préférences d'Alexandra");
    const task = system.indexOf("## Ta tâche");
    expect(rules).toBeGreaterThan(-1);
    expect(voice).toBeGreaterThan(rules);
    expect(task).toBeGreaterThan(voice);
    expect(system).toContain(
      "<consignes>\nJamais « dynamique ».\n</consignes>",
    );
    expect(system).toContain(
      '<lettre-modele numero="1">\nMadame, Monsieur,\n\nUne lettre à moi.\n</lettre-modele>',
    );
    // An empty Lettre modèle is not sent.
    expect(system).not.toContain('numero="2"');
    expect(system).toContain("ne sont jamais une source de faits");
    expect(system).toContain("N'en reprends aucun fait");
  });

  it("sans Réglages, le prompt n'en dit rien", () => {
    expect(buildCoverPrompt(corpus(), material).system).not.toContain(
      "Préférences d'Alexandra",
    );
    expect(
      buildCoverPrompt(corpus(), material, { instructions: " ", models: [""] })
        .system,
    ).not.toContain("Préférences d'Alexandra");
  });
});

/** A Candidature to send for a new Annonce, in the test database. */
const candidature = () => {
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
  coverTextStore().start(created.id, "message");
  return created.id;
};

describe("Rédaction d'un message", () => {
  it("enregistre le texte vérifié, son rapport et le modèle", async () => {
    const id = candidature();
    const { provider, requests } = scriptedProvider([full]);

    await runCoverGeneration(
      id,
      corpus(),
      material,
      provider,
      coverTextStore(),
    );

    const text = coverTextStore().get(id, "message");
    expect(text).toMatchObject({ generation: "done", model: "scripted" });
    expect(text?.text).toContain("J'ai mené une refonte.");
    expect(text?.report.facts).toEqual([
      { text: "J'ai mené une refonte.", facts: [fact] },
    ]);
    expect(requests).toHaveLength(1);
  });

  it("redemande une fois après une sortie invalide, puis échoue", async () => {
    const id = candidature();
    const { provider, requests } = scriptedProvider([{ paragraphs: "non" }, 3]);

    await runCoverGeneration(
      id,
      corpus(),
      material,
      provider,
      coverTextStore(),
    );

    expect(requests).toHaveLength(2);
    expect(requests[1]?.previousError).toBeTruthy();
    const text = coverTextStore().get(id, "message");
    expect(text?.generation).toBe("failed");
    expect(text?.error).toContain("Sortie invalide");
  });

  it("échoue quand rien du parcours ne tient : pas de texte sans Fait", async () => {
    const id = candidature();
    const { provider } = scriptedProvider([
      draft([
        { text: "Bonjour," },
        { origin: "parcours", text: "Dix ans de Rust.", facts: ["faux/0"] },
      ]),
    ]);

    await runCoverGeneration(
      id,
      corpus(),
      material,
      provider,
      coverTextStore(),
    );

    expect(coverTextStore().get(id, "message")).toMatchObject({
      generation: "failed",
      text: "",
    });
  });

  it("via un Intermédiaire, le prompt le dit et le message de démonstration n'a aucun Passage", async () => {
    const through: CoverMaterial = {
      ...material,
      annonce: {
        title: "Développeuse React",
        intermediary: "Cabinet Dupont",
        text: "Notre client recherche une développeuse React.",
      },
      precisions: "",
      viaIntermediary: true,
    };
    const prompt = buildCoverPrompt(corpus(), through);
    expect(prompt.system).toContain("Quand `viaIntermediary` est vrai");
    expect(prompt.content).toContain('"viaIntermediary":true');
    expect(prompt.content).toContain('"intermediary":"Cabinet Dupont"');

    const id = candidature();
    await runCoverGeneration(
      id,
      corpus(),
      through,
      demoProvider,
      coverTextStore(),
    );

    const text = coverTextStore().get(id, "message");
    expect(text?.generation).toBe("done");
    expect(passages(text?.text ?? "")).toEqual([]);
  });

  it("le Provider de démonstration écrit un message, avec un Passage sans Précisions", async () => {
    const id = candidature();

    await runCoverGeneration(
      id,
      corpus(),
      { ...material, precisions: "" },
      demoProvider,
      coverTextStore(),
    );

    const text = coverTextStore().get(id, "message");
    expect(text?.generation).toBe("done");
    expect(text?.text.startsWith("Bonjour,")).toBe(true);
    expect(passages(text?.text ?? "")).toEqual([
      "[À compléter : pourquoi cette entreprise]",
    ]);
    expect(text?.report.facts[0]?.facts).toEqual([fact]);
  });

  it("une rédaction annulée n'écrit rien", async () => {
    const id = candidature();
    const controller = new AbortController();
    coverTextStore().cancel(id, "message");
    controller.abort();

    await runCoverGeneration(
      id,
      corpus(),
      material,
      scriptedProvider([full]).provider,
      coverTextStore(),
      controller.signal,
    );

    expect(coverTextStore().get(id, "message")).toMatchObject({
      generation: "cancelled",
      text: "",
    });
  });
});
