import { linkedinConnecteur } from "./linkedin.ts";
import type { Connecteur, FetchPage } from "./types.ts";

/**
 * The Plateformes a Recherche can query, by name: those with a Connecteur. The others
 * are shown, but cannot be ticked.
 */
export const connectedPlateformes: readonly string[] = ["LinkedIn"];

export const hasConnecteur = (plateforme: string) =>
  connectedPlateformes.includes(plateforme);

/** Every Connecteur, over a way to fetch pages. */
export const connecteurs = (fetchPage: FetchPage): Connecteur[] => [
  linkedinConnecteur(fetchPage),
];
