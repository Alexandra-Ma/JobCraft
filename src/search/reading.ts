import { z } from "zod";
import type { Provider } from "../generator/provider.ts";
import type { Offer } from "./connectors/types.ts";
import { offerContracts, workModes } from "./criteria.ts";

/**
 * What the text of an offer says of its ways of working and its contracts (ADR 0013):
 * several when it leaves the choice, none when it says nothing.
 */
export const readingSchema = z.object({
  workModes: z.array(z.enum(workModes)),
  contracts: z.array(z.enum(offerContracts)),
});

export type Reading = z.infer<typeof readingSchema>;

/** A small model is enough to sort a text (ADR 0013). `SEARCH_MODEL` changes it. */
export const defaultSearchModel = "claude-haiku-5-5";

/** The rules of the reading, validated by Alexandra (spec, 2026-11-05). */
export const readingPrompt = `Tu lis une offre d'emploi publiée en France et tu indiques ce qu'elle dit de son mode de travail et de son contrat. Tu ne devines rien : ce que le texte ne dit pas reste vide.

Mode de travail (workModes), plusieurs valeurs si l'offre laisse le choix :
- remote : entièrement ou presque entièrement à distance. Des venues ponctuelles (séminaire, réunion trimestrielle) restent remote.
- hybrid : des jours réguliers sur site, par exemple « 2 jours de télétravail par semaine ». Un « télétravail possible » sans précision est hybrid.
- on-site : pas de télétravail, ou seulement de façon exceptionnelle.
- Liste vide : le texte ne dit rien du lieu de travail au-delà de la ville.

Contrat (contracts), plusieurs valeurs si l'offre en propose plusieurs : cdi, cdd, freelance (indépendant, mission), alternance (apprentissage, professionnalisation), stage, interim, other (VIE, portage, bénévolat…). Liste vide si le texte ne le dit pas.`;

/** A reading, with what it cost. */
export type ReadResult = {
  reading: Reading;
  model: string;
  inputTokens: number;
  outputTokens: number;
};

/** What reads the text of offers, or why none can. */
export type OfferReader =
  | { read(offer: Offer): Promise<ReadResult> }
  | { unavailable: string };

/**
 * Reads an offer with a LLM: its title, which often says the contract, and its text.
 * An invalid output is asked again once, with why; both tries are paid for. Throws
 * when the second one is invalid too, or when the LLM fails.
 */
export async function readOffer(
  provider: Provider,
  offer: Pick<Offer, "title" | "text">,
): Promise<ReadResult> {
  const ask = (previousError?: string) =>
    provider.generate({
      system: readingPrompt,
      context: "",
      content: `# L'offre\n${offer.title}\n\n${offer.text}`,
      schema: readingSchema,
      ...(previousError ? { previousError } : {}),
    });
  let result = await ask();
  let reading = readingSchema.safeParse(result.output);
  let inputTokens = result.inputTokens;
  let outputTokens = result.outputTokens;
  if (!reading.success) {
    result = await ask(z.prettifyError(reading.error));
    reading = readingSchema.safeParse(result.output);
    inputTokens += result.inputTokens;
    outputTokens += result.outputTokens;
  }
  if (!reading.success) {
    throw new Error(
      `Lecture de l'offre invalide : ${z.prettifyError(reading.error)}`,
    );
  }
  return {
    reading: reading.data,
    model: result.model,
    inputTokens,
    outputTokens,
  };
}

/** The reader over a LLM. */
export const offerReader = (provider: Provider): OfferReader => ({
  read: (offer) => readOffer(provider, offer),
});

const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Without a LLM (development, end-to-end tests, `CV_PROVIDER=demo`): a reading by plain
 * words, enough to see offers kept or set aside. No API, no cost.
 */
export const demoReader: OfferReader = {
  async read(offer) {
    const text = fold(`${offer.title}\n${offer.text}`);
    const says = (pattern: RegExp) => pattern.test(text);
    const reading: Reading = { workModes: [], contracts: [] };
    if (says(/teletravail complet|full remote|100 ?% (teletravail|remote)/)) {
      reading.workModes.push("remote");
    }
    if (says(/hybride|jours? de teletravail/)) reading.workModes.push("hybrid");
    if (says(/sur site|presentiel/)) reading.workModes.push("on-site");
    if (says(/\bcdi\b/)) reading.contracts.push("cdi");
    if (says(/\bcdd\b/)) reading.contracts.push("cdd");
    if (says(/freelance/)) reading.contracts.push("freelance");
    return { reading, model: "demo", inputTokens: 0, outputTokens: 0 };
  },
};
