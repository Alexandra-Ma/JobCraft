"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { cibleSchema } from "@/generator/cv";
import { generateCv } from "@/generator/generate";
import { providerFromEnv } from "@/generator/provider-from-env";
import { requireSession } from "./session";
import { doneParams } from "./usages";

export type CibleFormState = {
  values?: { title: string; keywords: string; company: string };
  errors?: Record<string, string>;
};

const text = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

/**
 * Generates a CV for the Cible typed in the form, then opens it. Synchronous for now:
 * the generation in the background comes with ticket 03.
 */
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
  if (!provider) {
    return {
      values,
      errors: {
        "": "Aucun fournisseur de LLM n'est configuré : la génération n'est pas disponible (variable CV_PROVIDER).",
      },
    };
  }
  const id = await generateCv(
    corpusStore().readComplete(),
    cible.data,
    provider,
    cvStore(),
  );
  const name = cvStore().get(id)?.name ?? "";
  // The list and the count in the navigation show the new CV.
  refresh();
  redirect(`/admin/cv/${id}?${doneParams.created}=${encodeURIComponent(name)}`);
}
