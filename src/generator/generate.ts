import { z } from "zod";
import type { CvStore } from "@/corpus/cv-store";
import type { Corpus } from "@/corpus/schema";
import { type Cible, cvDraftSchema } from "./cv";
import { mergeDraft } from "./merge";
import { buildPrompt } from "./prompt";
import type { Provider } from "./provider";

/** The default private name of a CV: « Entreprise · Poste », or the job aimed at. */
export function defaultName(cible: Cible): string {
  return cible.company ? `${cible.company} · ${cible.title}` : cible.title;
}

/**
 * Generates a CV for the Cible: the Provider proposes, the output is checked (one more
 * try if it is invalid), and the merge keeps only what the Corpus backs. Returns the CV,
 * done or failed.
 */
export async function generateCv(
  corpus: Corpus,
  cible: Cible,
  provider: Provider,
  store: CvStore,
): Promise<number> {
  const cvId = store.start(cible, defaultName(cible));
  const { system, content } = buildPrompt(corpus, cible);
  try {
    let result = await provider.generate({
      system,
      content,
      schema: cvDraftSchema,
    });
    let draft = cvDraftSchema.safeParse(result.output);
    if (!draft.success) {
      result = await provider.generate({
        system,
        content,
        schema: cvDraftSchema,
        previousError: z.prettifyError(draft.error),
      });
      draft = cvDraftSchema.safeParse(result.output);
    }
    if (!draft.success) {
      store.fail(cvId, `Sortie invalide : ${z.prettifyError(draft.error)}`);
      return cvId;
    }
    const { cv, report } = mergeDraft(corpus, draft.data, cible);
    store.finish(cvId, {
      content: cv,
      report,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    });
  } catch (error) {
    store.fail(cvId, error instanceof Error ? error.message : String(error));
  }
  return cvId;
}
