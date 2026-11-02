import { foldName } from "../generator/plateforme.ts";
import type { Offer } from "./connectors/types.ts";
import type { Criteria } from "./criteria.ts";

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
 * Why an offer is not kept, if it is not: closed, an excluded word in its title, an
 * excluded company (its name containing the one excluded), or a contract or a way of
 * working the Recherche does not want, when the Plateforme said them.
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
  if (
    offer.contract &&
    criteria.contracts.length > 0 &&
    !criteria.contracts.some((contract) => contract === offer.contract)
  ) {
    return "other-contract";
  }
  if (
    offer.workMode &&
    criteria.workModes.length > 0 &&
    !criteria.workModes.includes(offer.workMode)
  ) {
    return "other-work-mode";
  }
  return undefined;
}
