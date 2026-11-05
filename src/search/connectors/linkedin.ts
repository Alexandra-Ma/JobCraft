import { type HTMLElement, parse } from "node-html-parser";
import { z } from "zod";
import type { Contract, Criteria, MaxAge, WorkMode } from "../criteria.ts";
import type { Card, Connecteur, Detailed, FetchPage, Listed } from "./types.ts";

/**
 * LinkedIn, read by the public pages of its offers, without an account (ADR 0010):
 * a page of the search, then the page of each new offer.
 */
const searchUrl =
  "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search";
const postingUrl = "https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/";

/** The link an Annonce keeps: the same offer always has the same one. */
export const canonicalUrl = (id: string) =>
  `https://www.linkedin.com/jobs/view/${id}`;

/** `f_TPR`: how old the offers can be, in seconds. */
const ages: Record<MaxAge, string> = {
  day: "r86400",
  week: "r604800",
  month: "r2592000",
};

/**
 * `f_WT`: on site, remote, hybrid. Without an account, LinkedIn ignores it (seen on
 * 2026-11-05): sent in case it filters again, the text of the offer is read (ADR 0013).
 */
const workModes: Record<WorkMode, string> = {
  "on-site": "1",
  remote: "2",
  hybrid: "3",
};

/**
 * `f_JT`: LinkedIn knows neither CDI nor CDD, only full time (F), part time (P),
 * contract (C), temporary (T), internship (I) and other (O). Approximate; and ignored
 * without an account, like `f_WT`: the contract is read in the text of the offer.
 */
const jobTypes: Record<Contract, string[]> = {
  cdi: ["F"],
  cdd: ["C", "T"],
  interim: ["T"],
  freelance: ["C"],
  stage: ["I"],
  alternance: ["I"],
};

/** The distances LinkedIn offers, in miles. */
const distances = [5, 10, 25, 50, 100];

const milesOf = (km: number) =>
  distances.reduce((best, miles) =>
    Math.abs(miles * 1.609 - km) < Math.abs(best * 1.609 - km) ? miles : best,
  );

/** The address of a page of the search, `offset` offers already read. */
export function listUrl(criteria: Criteria, offset: number): string {
  const params = new URLSearchParams({
    keywords: criteria.keywords,
    location:
      criteria.location.kind === "france" ? "France" : criteria.location.name,
  });
  if (criteria.location.kind === "commune" && criteria.radiusKm !== undefined) {
    params.set("distance", String(milesOf(criteria.radiusKm)));
  }
  params.set("f_TPR", ages[criteria.maxAge]);
  if (criteria.workModes.length > 0) {
    params.set(
      "f_WT",
      criteria.workModes.map((mode) => workModes[mode]).join(","),
    );
  }
  const types = [
    ...new Set(criteria.contracts.flatMap((contract) => jobTypes[contract])),
  ];
  if (types.length > 0) params.set("f_JT", types.join(","));
  params.set("start", String(offset));
  return `${searchUrl}?${params}`;
}

/**
 * The text of an element, its entities decoded: LinkedIn escapes its titles twice
 * (`&amp;amp;`).
 */
const textOf = (element: HTMLElement | null) => {
  const once = element?.text.replace(/\s+/g, " ").trim() ?? "";
  return parse(once).text.trim();
};

/** Text of an HTML block: the blocks on their own lines, the blank runs folded. */
const blockText = (element: HTMLElement) =>
  element.structuredText
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

/** A login asked for instead of the page: LinkedIn refuses to answer without an account. */
const isAuthwall = (root: HTMLElement) =>
  root.querySelector(".authwall-join-form, form[action*='login']") !== null &&
  root.querySelector(".show-more-less-html__markup, [data-entity-urn]") ===
    null;

const day = z.iso.date();

/** The offers of a page of the search, in the order shown. */
export function parseList(html: string): Card[] {
  return parse(html)
    .querySelectorAll("[data-entity-urn^='urn:li:jobPosting:']")
    .flatMap((card): Card[] => {
      const id = /(\d+)$/.exec(card.getAttribute("data-entity-urn") ?? "")?.[1];
      const title = textOf(card.querySelector(".base-search-card__title"));
      if (!id || !title) return [];
      const company = textOf(card.querySelector(".base-search-card__subtitle"));
      const postedAt = card
        .querySelector("time[datetime]")
        ?.getAttribute("datetime");
      return [
        {
          externalId: id,
          url: canonicalUrl(id),
          title,
          ...(company ? { company } : {}),
          ...(postedAt && day.safeParse(postedAt).success ? { postedAt } : {}),
        },
      ];
    });
}

/** The page of an offer: its text, and whether it still takes applications. */
export function parseDetail(html: string, card: Card): Detailed {
  const root = parse(html);
  if (isAuthwall(root)) {
    return {
      ok: false,
      kind: "refused",
      reason: "LinkedIn demande de se connecter.",
    };
  }
  const description = root.querySelector(".show-more-less-html__markup");
  const text = description ? blockText(description) : "";
  if (!text) {
    return {
      ok: false,
      kind: "failed",
      reason: "La page de l'offre n'a pas de description.",
    };
  }
  const title =
    textOf(root.querySelector(".top-card-layout__title")) || card.title;
  const company =
    textOf(root.querySelector(".topcard__org-name-link")) || card.company;
  const closed =
    root.querySelector(".closed-job") !== null ||
    /n[’']accepte plus de candidatures|no longer accepting applications/i.test(
      root.text,
    );
  return {
    ok: true,
    offer: {
      text,
      title,
      ...(company ? { company } : {}),
      ...(card.postedAt ? { postedAt: card.postedAt } : {}),
      closed,
    },
  };
}

/** Why an answer is a refusal: too many requests (429), LinkedIn's own (999), a redirect. */
const refusal = (status: number) =>
  status === 429 || status === 999 || (status >= 300 && status < 400)
    ? `LinkedIn refuse les requêtes (${status}).`
    : undefined;

/** The Connecteur of LinkedIn, over a way to fetch its pages. */
export function linkedinConnecteur(fetchPage: FetchPage): Connecteur {
  return {
    plateforme: "LinkedIn",
    maxPages: 4,
    detailRequest: true,

    async list(criteria, offset): Promise<Listed> {
      try {
        const { status, body } = await fetchPage(listUrl(criteria, offset));
        const refused = refusal(status);
        if (refused) return { ok: false, kind: "refused", reason: refused };
        // Past the last offer, LinkedIn answers with nothing.
        if (status === 400 || status === 404) return { ok: true, cards: [] };
        if (status !== 200) {
          return { ok: false, kind: "failed", reason: `Réponse ${status}.` };
        }
        if (isAuthwall(parse(body))) {
          return {
            ok: false,
            kind: "refused",
            reason: "LinkedIn demande de se connecter.",
          };
        }
        return { ok: true, cards: parseList(body) };
      } catch (error) {
        return { ok: false, kind: "failed", reason: messageOf(error) };
      }
    },

    async detail(card): Promise<Detailed> {
      try {
        const { status, body } = await fetchPage(
          `${postingUrl}${card.externalId}`,
        );
        const refused = refusal(status);
        if (refused) return { ok: false, kind: "refused", reason: refused };
        if (status !== 200) {
          return { ok: false, kind: "failed", reason: `Réponse ${status}.` };
        }
        return parseDetail(body, card);
      } catch (error) {
        return { ok: false, kind: "failed", reason: messageOf(error) };
      }
    },
  };
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
