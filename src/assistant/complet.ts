import type { Engine } from "./engine";
import { acceptPapotage, papotagePrompt } from "./papotage";
import type { Lang } from "./router";
import {
  type Triage,
  type TriageCatalog,
  triagePrompt,
  triageSchema,
  validateTriage,
} from "./triage";

/*
 * Ce que le Mode Complet ajoute au Mode Simple, pour une question que le code
 * n'a pas routée : le tri, puis le papotage s'il y a lieu. Aucun historique
 * n'est envoyé au modèle : chaque question est indépendante.
 */

export type CompletAnswer =
  | Exclude<Triage, { kind: "papotage" }>
  /** `text` vaut `null` si le filtre du code a rejeté la réponse du modèle. */
  | { kind: "papotage"; text: string | null };

/** Le tri et la grammaire, préparés une fois pour toutes les questions. */
export type TriageSetup = {
  catalog: TriageCatalog;
  prompt: string;
  schema: object;
};

export function prepareTriage(catalog: TriageCatalog): TriageSetup {
  return {
    catalog,
    prompt: triagePrompt(catalog),
    schema: triageSchema(catalog),
  };
}

export async function answerUnrouted(
  engine: Engine,
  setup: TriageSetup,
  question: string,
  lang: Lang,
): Promise<CompletAnswer> {
  const raw = await engine.complete(
    [
      { role: "system", content: setup.prompt },
      { role: "user", content: question },
    ],
    { json: setup.schema, temperature: 0, maxTokens: 80 },
  );
  const triage = validateTriage(raw, setup.catalog);
  if (triage.kind !== "papotage") return triage;

  const papotage = await engine.complete(
    [
      { role: "system", content: papotagePrompt(lang) },
      { role: "user", content: question },
    ],
    { temperature: 0, maxTokens: 90, repetitionPenalty: 1.1 },
  );
  return { kind: "papotage", text: acceptPapotage(papotage) };
}
