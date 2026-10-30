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
 * Runs the generation of a CV already started: the Provider proposes, the output is
 * checked (one more try if it is invalid), and the merge keeps only what the Corpus
 * backs. Each step is written to the database, for the live follow-up (ADR 0005).
 * A cancelled generation stops there.
 */
export async function runGeneration(
  cvId: number,
  corpus: Corpus,
  cible: Cible,
  provider: Provider,
  store: CvStore,
  signal?: AbortSignal,
): Promise<void> {
  try {
    store.step(cvId, "analysis");
    const { system, context, content } = buildPrompt(corpus, cible);
    store.step(cvId, "selection");
    store.step(cvId, "writing");
    const ask = (previousError?: string) =>
      provider.generate({
        system,
        context,
        content,
        schema: cvDraftSchema,
        ...(previousError ? { previousError } : {}),
        ...(signal ? { signal } : {}),
      });
    let result = await ask();
    let draft = cvDraftSchema.safeParse(result.output);
    // Both tries are paid for.
    let inputTokens = result.inputTokens;
    let outputTokens = result.outputTokens;
    if (!draft.success && !signal?.aborted) {
      result = await ask(z.prettifyError(draft.error));
      draft = cvDraftSchema.safeParse(result.output);
      inputTokens += result.inputTokens;
      outputTokens += result.outputTokens;
    }
    if (signal?.aborted) return;
    if (!draft.success) {
      store.fail(cvId, `Sortie invalide : ${z.prettifyError(draft.error)}`);
      return;
    }
    store.step(cvId, "report");
    const { cv, report } = mergeDraft(corpus, draft.data, cible);
    store.finish(cvId, {
      content: cv,
      report,
      model: result.model,
      inputTokens,
      outputTokens,
    });
  } catch (error) {
    // Cancelled: the store already says so.
    if (signal?.aborted) return;
    store.fail(cvId, error instanceof Error ? error.message : String(error));
  }
}

/** Starts and runs a generation at once (tests, scripts). */
export async function generateCv(
  corpus: Corpus,
  cible: Cible,
  provider: Provider,
  store: CvStore,
): Promise<number> {
  const cvId = store.start(cible, defaultName(cible));
  await runGeneration(cvId, corpus, cible, provider, store);
  return cvId;
}
