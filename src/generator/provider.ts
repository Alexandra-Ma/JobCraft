import type { z } from "zod";
import {
  type AnnonceAnalysis,
  annonceAnalysisSchema,
} from "./annonce-analysis";
import { coverMaterialSchema } from "./cover-prompt";
import { type CoverDraft, coverDraftSchema } from "./cover-text";
import type { CvDraft } from "./cv";
import { promptAimSchema, promptCorpusSchema } from "./prompt";

/** What a generation asks of a Provider (ADR 0008): nothing specific to one LLM. */
export type GenerationRequest = {
  system: string;
  /** What stays the same from one request to the next (the Corpus): cacheable; may be empty. */
  context: string;
  /** What changes (the Annonce or the Cible). */
  content: string;
  /** The shape the output must have. */
  schema: z.ZodType;
  /** Set on the second try: why the first output was refused. */
  previousError?: string;
  /** Aborted when Alexandra cancels the generation. */
  signal?: AbortSignal;
};

export type GenerationResult = {
  output: unknown;
  model: string;
  inputTokens: number;
  outputTokens: number;
};

/** A LLM behind the generator: Claude today, others later (ADR 0008). */
export type Provider = {
  generate(request: GenerationRequest): Promise<GenerationResult>;
};

/** For tests: answers the scripted outputs, one per call, and keeps the requests. */
export function scriptedProvider(outputs: unknown[]) {
  const requests: GenerationRequest[] = [];
  const provider: Provider = {
    async generate(request) {
      requests.push(request);
      if (outputs.length === 0) throw new Error("No scripted output left.");
      return {
        output: outputs.shift(),
        model: "scripted",
        inputTokens: 0,
        outputTokens: 0,
      };
    },
  };
  return { provider, requests };
}

/** Waits, unless the generation is cancelled meanwhile. */
function pause(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("Génération annulée."));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new Error("Génération annulée."));
    });
  });
}

/** The content without its heading line (`# Le Corpus`). */
const afterHeading = (text: string) => text.slice(text.indexOf("\n") + 1);

/**
 * The analysis of an Annonce without a LLM: its first line as the job, the « Entreprise : »
 * and « Compétences : » lines if it has them. Enough to check the fields by hand.
 */
function demoAnalysis(content: string) {
  const lines = afterHeading(content)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const after = (label: RegExp) =>
    lines
      .find((line) => label.test(line))
      ?.replace(label, "")
      .trim() ?? "";
  const output: AnnonceAnalysis = {
    title: lines[0] ?? "",
    company: after(/^entreprise\s*:\s*/i),
    postedAt: "",
    keywords: after(/^comp[ée]tences\s*:\s*/i)
      .split(",")
      .map((keyword) => keyword.trim())
      .filter(Boolean),
  };
  return { output, model: "demo", inputTokens: 0, outputTokens: 0 };
}

/**
 * A letter or a message without a LLM: the job, the first missions of the Corpus, the
 * Précisions as they are (or a Passage à compléter without them), the usual formulas.
 */
function demoCoverText(request: GenerationRequest) {
  const corpus = promptCorpusSchema.parse(
    JSON.parse(afterHeading(request.context)),
  );
  const material = coverMaterialSchema.parse(
    JSON.parse(afterHeading(request.content)),
  );
  const letter = material.format === "letter";
  const text = new Map(corpus.facts.map((fact) => [fact.path, fact.text]));
  const proofs = (corpus.experiences[0]?.missions ?? [])
    .slice(0, letter ? 2 : 1)
    .flatMap((path) => {
      const proof = text.get(path);
      return proof
        ? [{ origin: "parcours" as const, text: proof, facts: [path] }]
        : [];
    });
  const job = material.annonce?.title ?? material.title;
  const company =
    material.annonce?.intermediary ??
    material.annonce?.company ??
    material.recipient;
  const formula = (paragraph: string) => ({
    origin: "formule" as const,
    text: paragraph,
    facts: [],
  });
  const output: CoverDraft = {
    paragraphs: [
      formula(letter ? "Madame, Monsieur," : "Bonjour,"),
      {
        origin: material.annonce ? "annonce" : "precisions",
        text: job
          ? `Je vous propose ma candidature au poste de ${job}${company ? ` chez ${company}` : ""}.`
          : `Je vous propose ma candidature${company ? ` chez ${company}` : ""}.`,
        facts: [],
      },
      ...proofs,
      ...(material.precisions.trim() !== ""
        ? [
            {
              origin: "precisions" as const,
              text: material.precisions.trim(),
              facts: [],
            },
          ]
        : material.viaIntermediary
          ? // Through an Intermédiaire, the employer is unknown: nothing to complete.
            []
          : [
              {
                origin: "passage" as const,
                text: "pourquoi cette entreprise",
                facts: [],
              },
            ]),
      ...(material.instruction
        ? [formula(`(Consigne suivie : ${material.instruction})`)]
        : []),
      formula(
        letter
          ? "Je suis disponible pour un entretien."
          : "Mon CV est joint. Je suis disponible pour un échange.",
      ),
      formula(
        letter
          ? "Veuillez agréer, Madame, Monsieur, mes salutations distinguées."
          : "Cordialement,",
      ),
    ],
  };
  return { output, model: "demo", inputTokens: 0, outputTokens: 0 };
}

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Without a LLM (development, end-to-end tests): an honest CV made by plain code from
 * the Corpus. Every Experience with its missions, the Skills named by the Cible (or the
 * first ones) and the languages, the Faits that mention each keyword. No API, no cost.
 */
export const demoProvider: Provider = {
  async generate(request) {
    // `CV_DEMO_DELAY_MS`: the time a real LLM takes, to see the steps and to cancel.
    await pause(Number(process.env.CV_DEMO_DELAY_MS ?? 0), request.signal);
    if (request.schema === annonceAnalysisSchema) {
      return demoAnalysis(request.content);
    }
    if (request.schema === coverDraftSchema) return demoCoverText(request);
    const content = {
      ...promptCorpusSchema.parse(JSON.parse(afterHeading(request.context))),
      cible: promptAimSchema.parse(JSON.parse(afterHeading(request.content))),
    };
    const text = new Map(content.facts.map((fact) => [fact.path, fact.text]));
    const mentions = (term: string) =>
      content.facts
        .filter((fact) => fold(fact.text).includes(fold(term)))
        .map((fact) => fact.path)
        .slice(0, 3);
    const named = content.skills.filter((skill) =>
      content.cible.keywords.some((keyword) =>
        [skill.label, ...skill.aliases].some(
          (name) => fold(name) === fold(keyword),
        ),
      ),
    );
    const skills = [
      ...(named.length > 0
        ? named
        : content.skills.filter((skill) => !skill.languages).slice(0, 12)),
      ...content.skills.filter((skill) => skill.languages),
    ];
    const variant = content.experiences
      .flatMap((experience) => [experience.title, ...experience.titleVariants])
      .find((title) => fold(title) === fold(content.cible.title));
    const output: CvDraft = {
      title: variant ?? content.experiences[0]?.title ?? content.cible.title,
      summary: {
        text: text.get("profile/summary") ?? "",
        facts: ["profile/summary"],
      },
      experiences: content.experiences.map((experience) => ({
        id: experience.id,
        title: experience.title,
        bullets: experience.missions.map((path) => ({
          text: text.get(path) ?? "",
          facts: [path],
        })),
      })),
      skills: skills.map((skill) => skill.id),
      education: content.education.map((entry) => entry.id),
      keywords: content.cible.keywords.map((term) => ({
        term,
        facts: mentions(term),
      })),
    };
    return { output, model: "demo", inputTokens: 0, outputTokens: 0 };
  },
};
