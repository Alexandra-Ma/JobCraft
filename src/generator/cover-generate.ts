import { z } from "zod";
import type { CoverTextStore } from "@/corpus/cover-text-store";
import type { Corpus } from "@/corpus/schema";
import {
  buildCoverPrompt,
  type CoverMaterial,
  type WritingVoice,
} from "./cover-prompt";
import { assembleCoverText, coverDraftSchema } from "./cover-text";
import type { Provider } from "./provider";

/**
 * Runs the writing of a letter or a message already started: the Provider proposes,
 * the output is checked (one more try if it is invalid), and the code keeps only what
 * is backed (ADR 0017). A cancelled writing stops there.
 */
export async function runCoverGeneration(
  candidatureId: number,
  corpus: Corpus,
  material: CoverMaterial,
  provider: Provider,
  store: CoverTextStore,
  signal?: AbortSignal,
  voice?: WritingVoice,
): Promise<void> {
  const kind = material.format;
  try {
    const { system, context, content } = buildCoverPrompt(
      corpus,
      material,
      voice,
    );
    const ask = (previousError?: string) =>
      provider.generate({
        system,
        context,
        content,
        schema: coverDraftSchema,
        ...(previousError ? { previousError } : {}),
        ...(signal ? { signal } : {}),
      });
    let result = await ask();
    let draft = coverDraftSchema.safeParse(result.output);
    // Both tries are paid for.
    let inputTokens = result.inputTokens;
    let outputTokens = result.outputTokens;
    if (!draft.success && !signal?.aborted) {
      result = await ask(z.prettifyError(draft.error));
      draft = coverDraftSchema.safeParse(result.output);
      inputTokens += result.inputTokens;
      outputTokens += result.outputTokens;
    }
    if (signal?.aborted) return;
    if (!draft.success) {
      store.fail(
        candidatureId,
        kind,
        `Sortie invalide : ${z.prettifyError(draft.error)}`,
      );
      return;
    }
    const { text, report } = assembleCoverText(corpus, draft.data, {
      kind,
      annonce: Boolean(material.annonce?.text),
      precisions: material.precisions,
      viaIntermediary: material.viaIntermediary ?? false,
    });
    if (report.facts.length === 0) {
      // Nothing of the parcours is left: not a text to send.
      store.fail(
        candidatureId,
        kind,
        "Le texte proposé ne citait aucun Fait du Corpus : rien n'a été gardé.",
      );
      return;
    }
    store.finish(candidatureId, kind, {
      text,
      report,
      model: result.model,
      inputTokens,
      outputTokens,
    });
  } catch (error) {
    // Cancelled: the store already says so.
    if (signal?.aborted) return;
    store.fail(
      candidatureId,
      kind,
      error instanceof Error ? error.message : String(error),
    );
  }
}
