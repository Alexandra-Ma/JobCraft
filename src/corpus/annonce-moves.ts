import type { AnnonceStatus } from "./annonce-store.ts";

/**
 * The statuses Alexandra moves an Annonce to, by hand, from each one (ADR 0009).
 * « Retenue » never: it comes with the Candidature. The dead statuses lead nowhere.
 * Apart from the store: the status buttons, in the browser, read it too.
 */
export const manualMoves: Record<AnnonceStatus, readonly AnnonceStatus[]> = {
  "a-traiter": ["ecartee", "non-retenue", "expiree"],
  ecartee: ["a-traiter", "non-retenue", "expiree"],
  retenue: [],
  "non-retenue": [],
  expiree: [],
};
