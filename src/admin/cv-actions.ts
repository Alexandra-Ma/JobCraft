"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { cancelGeneration, track } from "@/generator/background";
import { type Cible, cibleSchema } from "@/generator/cv";
import { defaultName, runGeneration } from "@/generator/generate";
import type { Provider } from "@/generator/provider";
import { providerFromEnv } from "@/generator/provider-from-env";
import type { DeleteState } from "./collection-actions";
import { requireSession } from "./session";
import { cvUsagesOf, doneParams } from "./usages";

export type CibleFormState = {
  values?: { title: string; keywords: string; company: string };
  errors?: Record<string, string>;
};

const text = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

const noProvider =
  "Aucun fournisseur de LLM n'est configuré : la génération n'est pas disponible (variable CV_PROVIDER).";

/** Runs the generation after the response (ADR 0005): the page follows it live. */
function inBackground(cvId: number, cible: Cible, provider: Provider) {
  after(() =>
    track(cvId, (signal) =>
      runGeneration(
        cvId,
        corpusStore().readComplete(),
        cible,
        provider,
        cvStore(),
        signal,
      ),
    ),
  );
}

/** Starts a CV for the Cible typed in the form, and opens it while it is written. */
export async function generateCvAction(
  _previous: CibleFormState,
  formData: FormData,
): Promise<CibleFormState> {
  await requireSession();
  const values = {
    title: text(formData, "title"),
    keywords: text(formData, "keywords"),
    company: text(formData, "company"),
  };
  const cible = cibleSchema.safeParse({
    title: values.title,
    // One per line, or separated by commas.
    keywords: values.keywords
      .split(/[\n,]/)
      .map((keyword) => keyword.trim())
      .filter(Boolean),
    ...(values.company.trim() ? { company: values.company } : {}),
  });
  if (!cible.success) {
    return {
      values,
      errors: Object.fromEntries(
        cible.error.issues.map((issue) => [
          String(issue.path[0]),
          issue.message,
        ]),
      ),
    };
  }
  const provider = providerFromEnv();
  if (!provider) return { values, errors: { "": noProvider } };
  const id = cvStore().start(cible.data, defaultName(cible.data));
  inBackground(id, cible.data, provider);
  // The list and the count in the navigation show the new CV.
  refresh();
  redirect(`/admin/cv/${id}`);
}

/** Cancels a generation still running. */
export async function cancelGenerationAction(cvId: number) {
  await requireSession();
  cancelGeneration(cvStore(), cvId);
  refresh();
}

/** Starts again a generation that failed or was cancelled, for the same Cible. */
export async function restartGenerationAction(cvId: number) {
  await requireSession();
  const store = cvStore();
  const cv = store.get(cvId);
  const provider = providerFromEnv();
  if (!cv?.cible || !provider || cv.generation === "running") return;
  store.restart(cvId);
  inBackground(cvId, cv.cible, provider);
  refresh();
}

/**
 * Deletes a CV, unless a Candidature uses it (step 3); a generation under way is
 * cancelled first. Back to the list, which tells it.
 */
export async function deleteCvAction(cvId: number): Promise<DeleteState> {
  await requireSession();
  const usages = cvUsagesOf(cvId);
  if (usages.length > 0) return { usages };
  const store = cvStore();
  const name = store.get(cvId)?.name ?? "";
  cancelGeneration(store, cvId);
  try {
    store.remove(cvId);
  } catch (error) {
    console.error(error);
    return {
      error: `La suppression de «\u00a0${name}\u00a0» a échoué\u00a0: rien n'a changé.`,
    };
  }
  refresh();
  redirect(`/admin/cv?${doneParams.deleted}=${encodeURIComponent(name)}`);
}
