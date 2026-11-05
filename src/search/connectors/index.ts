import { franceTravailConnecteur } from "./france-travail.ts";
import { joobleConnecteur } from "./jooble.ts";
import { linkedinConnecteur } from "./linkedin.ts";
import type { Connecteur, FetchPage } from "./types.ts";

/** The identifiers of the France Travail application, if set (`.env.production`). */
function franceTravailApplication() {
  const clientId = process.env.FRANCE_TRAVAIL_CLIENT_ID;
  const clientSecret = process.env.FRANCE_TRAVAIL_CLIENT_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

/** The key of the Jooble API, if set (`.env.production`). */
const joobleApiKey = () => process.env.JOOBLE_API_KEY || undefined;

/**
 * The Plateformes a Recherche can query, by name: those with a Connecteur (France
 * Travail and Jooble once their keys are set). The others are shown, but cannot be
 * ticked.
 */
export const connectedPlateformes = (): string[] => [
  "LinkedIn",
  ...(franceTravailApplication() ? ["France Travail"] : []),
  ...(joobleApiKey() ? ["Jooble"] : []),
];

export const hasConnecteur = (plateforme: string) =>
  connectedPlateformes().includes(plateforme);

/** Every Connecteur, over a way to fetch the pages of LinkedIn. */
export function connecteurs(fetchPage: FetchPage): Connecteur[] {
  const franceTravail = franceTravailApplication();
  const apiKey = joobleApiKey();
  return [
    linkedinConnecteur(fetchPage),
    ...(franceTravail
      ? [franceTravailConnecteur({ ...franceTravail, fetch })]
      : []),
    ...(apiKey ? [joobleConnecteur({ apiKey, fetch })] : []),
  ];
}
