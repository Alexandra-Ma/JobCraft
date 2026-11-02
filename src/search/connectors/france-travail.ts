import { z } from "zod";
import type { Contract, Criteria, MaxAge, WorkMode } from "../criteria.ts";
import type { Card, Connecteur, Detailed, Listed, Offer } from "./types.ts";

/**
 * France Travail, by its official API « Offres d'emploi v2 »: an application token
 * (OAuth2, client credentials), then a search whose answer already holds the text of
 * each offer. Its contracts and ways of working are checked by our code.
 */
const tokenUrl =
  "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire";
const searchUrl =
  "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search";
const scope = "api_offresdemploiv2 o2dsoffre";

/** The page of an offer on France Travail: the link an Annonce keeps. */
export const canonicalUrl = (id: string) =>
  `https://candidat.francetravail.fr/offres/recherche/detail/${id}`;

/** `publieeDepuis`, in days. */
const days: Record<MaxAge, string> = { day: "1", week: "7", month: "31" };

/** The offers of one search: the API gives 150 at most a page. */
const pageSize = 150;

/** The address of the search, `offset` offers already read. */
export function listUrl(criteria: Criteria, offset: number): string {
  const params = new URLSearchParams({
    motsCles: criteria.keywords,
    publieeDepuis: days[criteria.maxAge],
    range: `${offset}-${offset + pageSize - 1}`,
  });
  if (criteria.location.kind === "commune") {
    params.set("commune", criteria.location.insee);
    params.set("distance", String(criteria.radiusKm ?? 0));
  }
  return `${searchUrl}?${params}`;
}

const offerSchema = z.object({
  id: z.string(),
  intitule: z.string(),
  description: z.string().optional(),
  dateCreation: z.string().optional(),
  entreprise: z.object({ nom: z.string().optional() }).optional(),
  typeContrat: z.string().optional(),
  alternance: z.boolean().optional(),
});

type ApiOffer = z.infer<typeof offerSchema>;

const answerSchema = z.object({ resultats: z.array(offerSchema).default([]) });

/** `typeContrat` in our words: CDI, CDD, intérim (MIS), freelance (LIB). */
const contracts: Record<string, Contract> = {
  CDI: "cdi",
  CDD: "cdd",
  MIS: "interim",
  LIB: "freelance",
};

const contractOf = (offer: ApiOffer): Contract | "other" =>
  offer.alternance
    ? "alternance"
    : (contracts[offer.typeContrat ?? ""] ?? "other");

/**
 * The way of working an offer tells in its text: France Travail has no field for it.
 * Full remote, then any remote work (hybrid), otherwise on site.
 */
export function workModeOf(text: string): WorkMode {
  if (
    /t[ée]l[ée]travail\s+(complet|total|int[ée]gral|[àa]\s*100)|full\s*remote|100\s*%\s*(t[ée]l[ée]travail|remote)/i.test(
      text,
    )
  ) {
    return "remote";
  }
  return /t[ée]l[ée]travail|hybride|remote/i.test(text) ? "hybrid" : "on-site";
}

const day = z.iso.date();

/** An offer of the API as our Offer. */
function offerOf(offer: ApiOffer): Offer {
  const text = (offer.description ?? "").trim();
  const posted = offer.dateCreation?.slice(0, 10);
  return {
    text,
    title: offer.intitule.trim(),
    ...(offer.entreprise?.nom?.trim()
      ? { company: offer.entreprise.nom.trim() }
      : {}),
    ...(posted && day.safeParse(posted).success ? { postedAt: posted } : {}),
    // The API gives only the offers still open.
    closed: false,
    contract: contractOf(offer),
    workMode: workModeOf(`${offer.intitule}\n${text}`),
  };
}

const tokenSchema = z.object({
  access_token: z.string(),
  expires_in: z.number().optional(),
});

/** The Connecteur of France Travail, with the identifiers of the application. */
export function franceTravailConnecteur({
  clientId,
  clientSecret,
  fetch,
}: {
  clientId: string;
  clientSecret: string;
  fetch: typeof globalThis.fetch;
}): Connecteur {
  /** The token of this run, asked for once. */
  let token: Promise<string> | undefined;
  /** The offers listed, read again by `detail` without a request. */
  const listed = new Map<string, Offer>();

  async function askToken(): Promise<string> {
    const response = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
        scope,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(
        `France Travail refuse les identifiants de l'application (${response.status}).`,
      );
    }
    return tokenSchema.parse(await response.json()).access_token;
  }

  return {
    plateforme: "France Travail",
    maxPages: 1,
    detailRequest: false,

    async list(criteria, offset): Promise<Listed> {
      let bearer: string;
      try {
        token ??= askToken();
        bearer = await token;
      } catch (error) {
        // Without a token, nothing more is asked in this run.
        return { ok: false, kind: "refused", reason: messageOf(error) };
      }
      try {
        const response = await fetch(listUrl(criteria, offset), {
          headers: {
            Authorization: `Bearer ${bearer}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(15_000),
        });
        if (response.status === 204) return { ok: true, cards: [] };
        if (response.status === 401 || response.status === 403) {
          return {
            ok: false,
            kind: "refused",
            reason: `France Travail refuse l'accès (${response.status}).`,
          };
        }
        if (response.status === 429) {
          return {
            ok: false,
            kind: "refused",
            reason: "France Travail refuse les requêtes (429).",
          };
        }
        if (response.status !== 200 && response.status !== 206) {
          return {
            ok: false,
            kind: "failed",
            reason: `Réponse ${response.status}.`,
          };
        }
        const { resultats } = answerSchema.parse(await response.json());
        return {
          ok: true,
          cards: resultats.map((offer): Card => {
            const read = offerOf(offer);
            listed.set(offer.id, read);
            return {
              externalId: offer.id,
              url: canonicalUrl(offer.id),
              title: read.title,
              ...(read.company ? { company: read.company } : {}),
              ...(read.postedAt ? { postedAt: read.postedAt } : {}),
            };
          }),
        };
      } catch (error) {
        return { ok: false, kind: "failed", reason: messageOf(error) };
      }
    },

    async detail(card): Promise<Detailed> {
      const offer = listed.get(card.externalId);
      if (!offer?.text) {
        return {
          ok: false,
          kind: "failed",
          reason: "L'offre n'a pas de description.",
        };
      }
      return { ok: true, offer };
    },
  };
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
