import { foldName } from "../generator/plateforme.ts";
import type { Offer } from "./connectors/types.ts";
import type { Criteria, OfferContract, WorkMode } from "./criteria.ts";

/** Why an offer read is not kept as an Annonce. */
export type Rejection =
  | "closed"
  | "excluded-word"
  | "excluded-company"
  | "other-contract"
  | "other-work-mode";

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether `word` is a whole word of `text`, case and accents aside. */
const hasWord = (text: string, word: string) =>
  new RegExp(`(^|[^a-z0-9])${escaped(foldName(word))}($|[^a-z0-9])`).test(
    foldName(text),
  );

/**
 * What an offer says of its contracts and ways of working: by its Plateforme, or read
 * in its text (ADR 0013). Left out: not said by the Plateforme, to be read.
 */
export type Terms = {
  contracts?: readonly OfferContract[];
  workModes?: readonly WorkMode[];
};

/**
 * Whether what an offer says fits what a Profil de recherche wants: nothing wanted,
 * nothing said, or at least one of the choices offered is wanted.
 */
const fits = <T>(said: readonly T[] | undefined, wanted: readonly T[]) =>
  wanted.length === 0 ||
  said === undefined ||
  said.length === 0 ||
  said.some((value) => wanted.includes(value));

/**
 * An offer silent on its way of working, for a Profil that wants remote work only:
 * set aside, an offer in remote work almost always says it (spec, 2026-11-05).
 */
const silentForRemoteOnly = (
  said: readonly WorkMode[] | undefined,
  wanted: readonly WorkMode[],
) =>
  said !== undefined &&
  said.length === 0 &&
  wanted.length === 1 &&
  wanted[0] === "remote";

/**
 * Why an offer is not kept for its contracts or its ways of working, if it is not. An
 * offer of an excerpt only (ADR 0014) silent on its way of working is kept, even for
 * remote work only: an excerpt is too short to say it.
 */
export function mismatchOf(
  terms: Terms,
  criteria: Criteria,
  { excerptOnly = false }: { excerptOnly?: boolean } = {},
): "other-contract" | "other-work-mode" | undefined {
  if (!fits(terms.contracts, criteria.contracts)) return "other-contract";
  if (
    !fits(terms.workModes, criteria.workModes) ||
    (!excerptOnly && silentForRemoteOnly(terms.workModes, criteria.workModes))
  ) {
    return "other-work-mode";
  }
  return undefined;
}

/**
 * Whether the text of an offer must be read: the Profil de recherche wants contracts
 * or ways of working its Plateforme did not say.
 */
export const needsReading = (terms: Terms, criteria: Criteria) =>
  (criteria.contracts.length > 0 && terms.contracts === undefined) ||
  (criteria.workModes.length > 0 && terms.workModes === undefined);

/**
 * Why an offer is not kept, if it is not: closed, an excluded word in its title, an
 * excluded company (its name containing the one excluded), or contracts or ways of
 * working its Plateforme said and the Profil de recherche does not want.
 */
export function rejectionOf(
  offer: Offer,
  criteria: Criteria,
): Rejection | undefined {
  if (offer.closed) return "closed";
  if (criteria.excludedWords.some((word) => hasWord(offer.title, word))) {
    return "excluded-word";
  }
  const company = foldName(offer.company ?? "");
  if (
    company &&
    criteria.excludedCompanies.some((excluded) =>
      company.includes(foldName(excluded)),
    )
  ) {
    return "excluded-company";
  }
  return mismatchOf(offer, criteria);
}
