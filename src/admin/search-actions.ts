"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { annonceStore } from "@/corpus/annonce-store";
import { type SearchInput, searchStore } from "@/corpus/search-store";
import { hasConnecteur } from "@/search/connectors";
import type { DeleteState } from "./collection-actions";
import { type FormState, fieldErrors, formToObject } from "./form";
import { searchFormSchema, searchFormValues } from "./search-form-values";
import { searchesPath } from "./sections";
import { requireSession } from "./session";
import { doneParams } from "./usages";

type Checked =
  | { ok: true; input: SearchInput }
  | { ok: false; state: FormState };

/** The form checked: errors beside their fields, only Plateformes with a Connecteur. */
function check(submission: number, formData: FormData): Checked {
  const values = formToObject(formData);
  const parsed = searchFormSchema.safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      state: { submission, values, errors: fieldErrors(parsed.error, []) },
    };
  }
  const connected = new Set(
    annonceStore()
      .plateformes()
      .filter((plateforme) => hasConnecteur(plateforme.name))
      .map((plateforme) => plateforme.id),
  );
  if (!parsed.data.plateformeIds.every((id) => connected.has(id))) {
    return {
      ok: false,
      state: {
        submission,
        values,
        errors: {
          plateformes: "Seules les Plateformes avec un Connecteur se cochent.",
        },
      },
    };
  }
  return { ok: true, input: parsed.data };
}

/** Saves a new Recherche, then its page, which tells it. */
export async function createSearchAction(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const checked = check(previous.submission + 1, formData);
  if (!checked.ok) return checked.state;
  const id = searchStore().create(checked.input);
  refresh();
  redirect(
    `${searchesPath}/${id}?${doneParams.created}=${encodeURIComponent(checked.input.name)}`,
  );
}

/** Replaces the criteria, Plateformes and pause of a Recherche. */
export async function updateSearchAction(
  searchId: number,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const checked = check(submission, formData);
  if (!checked.ok) return checked.state;
  if (!searchStore().update(searchId, checked.input)) redirect(searchesPath);
  refresh();
  return {
    submission,
    values: searchFormValues(checked.input),
    saved: true,
  };
}

/**
 * Deletes a Recherche, or archives it when Annonces came from it, then back to the
 * list, which tells it.
 */
export async function deleteSearchAction(
  searchId: number,
): Promise<DeleteState> {
  await requireSession();
  const store = searchStore();
  const row = store.get(searchId);
  if (!row) redirect(searchesPath);
  if (!store.remove(searchId)) {
    return {
      error: `La suppression de « ${row.name} » a échoué : rien n'a changé.`,
    };
  }
  refresh();
  redirect(
    `${searchesPath}?${doneParams.deleted}=${encodeURIComponent(row.name)}`,
  );
}

const communesSchema = z.array(
  z.object({ nom: z.string(), code: z.string(), codeDepartement: z.string() }),
);

/** A commune of the official list, as a Recherche keeps it. */
export type Commune = { name: string; insee: string; departement: string };

/**
 * The communes whose name starts like `query`, the most populated first, from the
 * official list (geo.api.gouv.fr); none when it cannot be reached.
 */
export async function findCommunesAction(query: string): Promise<Commune[]> {
  await requireSession();
  const name = query.trim();
  if (name.length < 2) return [];
  const url = new URL("https://geo.api.gouv.fr/communes");
  url.search = new URLSearchParams({
    nom: name,
    fields: "nom,code,codeDepartement",
    boost: "population",
    limit: "10",
  }).toString();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return [];
    return communesSchema.parse(await response.json()).map((commune) => ({
      name: commune.nom,
      insee: commune.code,
      departement: commune.codeDepartement,
    }));
  } catch {
    return [];
  }
}
