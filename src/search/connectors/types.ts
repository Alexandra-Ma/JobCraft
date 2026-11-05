import type { Criteria, OfferContract, WorkMode } from "../criteria.ts";

/** An offer as a list of the Plateforme shows it: enough to know whether it was seen. */
export type Card = {
  externalId: string;
  /** Its canonical link: the one the Annonce keeps. */
  url: string;
  title: string;
  company?: string;
  /** `AAAA-MM-JJ`. */
  postedAt?: string;
};

/** An offer read on its own page: what becomes the Annonce. */
export type Offer = {
  text: string;
  title: string;
  company?: string;
  postedAt?: string;
  /** The Date limite, `AAAA-MM-JJ`. */
  deadline?: string;
  /** Applications are closed: not kept, only offers still open are searched. */
  closed: boolean;
  /**
   * Its contracts and ways of working, when the Plateforme says them itself; checked
   * against the Profil de recherche. Left out, the text of the offer is read for them
   * (ADR 0013).
   */
  contracts?: OfferContract[];
  workModes?: WorkMode[];
};

/**
 * Why a request gave nothing: the Plateforme refused it (too many requests, a login
 * asked for), and no more requests go there in this run; or this one failed.
 */
export type Failure = { kind: "refused" | "failed"; reason: string };

export type Listed = { ok: true; cards: Card[] } | ({ ok: false } & Failure);

export type Detailed = { ok: true; offer: Offer } | ({ ok: false } & Failure);

/** A page fetched: its status and its body. */
export type Fetched = { status: number; body: string };

/** Fetches a page of a Plateforme; a network error throws. */
export type FetchPage = (url: string) => Promise<Fetched>;

/** What lets a Recherche query a Plateforme (glossary: Connecteur). */
export type Connecteur = {
  /** The name of its Plateforme. */
  plateforme: string;
  /** The pages of a list read at most per Recherche. */
  maxPages: number;
  /** Whether reading an offer is a request of its own (to wait before), or in the list. */
  detailRequest: boolean;
  /**
   * Whether its offers are only an excerpt (Jooble, ADR 0014): too short to say their
   * Mode de travail, an offer silent on it is kept even for remote work only.
   */
  excerptOnly?: boolean;
  /** The next page of the offers matching `criteria`, `offset` offers already read. */
  list(criteria: Criteria, offset: number): Promise<Listed>;
  detail(card: Card): Promise<Detailed>;
};
