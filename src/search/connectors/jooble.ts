import { parse } from "node-html-parser";
import { z } from "zod";
import type { Criteria, MaxAge } from "../criteria.ts";
import type { Card, Connecteur, Detailed, Listed, Offer } from "./types.ts";

/**
 * Jooble, an aggregator, by its API: one search whose answer gives, for each offer, an
 * excerpt only; its page is behind Cloudflare. The Annonce keeps that excerpt and the
 * site the offer comes from (ADR 0014). Neither the contract nor the Mode de travail is
 * given: they are read in the title and the excerpt (ADR 0013).
 */
const apiUrl = (apiKey: string) => `https://fr.jooble.org/api/${apiKey}`;

/** The offers of one search: one page per Recherche. */
const pageSize = 50;

/** `datecreatedfrom`: how many days back. */
const days: Record<MaxAge, number> = { day: 1, week: 7, month: 30 };

/**
 * The radiuses Jooble knows, in km; any other falls back to its default (seen on
 * 2026-11-05: 10 and 150 km give the same offers as 16).
 */
const radiuses = [0, 4, 8, 16, 26, 40, 80] as const;

/** The radius Jooble knows just above the one asked for, 80 km at most. */
export const radiusOf = (km: number) =>
  radiuses.find((radius) => radius >= km) ?? 80;

/** A day in Paris, `AAAA-MM-JJ`. */
const parisDay = (date: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(date);

/** The body of the search, on the day `today`. */
export function requestBody(
  criteria: Criteria,
  today: Date,
): Record<string, string> {
  const from = new Date(today.getTime() - days[criteria.maxAge] * 86_400_000);
  return {
    keywords: criteria.keywords,
    location:
      criteria.location.kind === "france" ? "France" : criteria.location.name,
    ...(criteria.location.kind === "commune" && criteria.radiusKm !== undefined
      ? { radius: String(radiusOf(criteria.radiusKm)) }
      : {}),
    datecreatedfrom: parisDay(from),
    page: "1",
    ResultOnPage: String(pageSize),
  };
}

/**
 * The id of an offer, read in its link (`/jdp/<id>` or `/desc/<id>`): the `id` of the
 * answer is a 64-bit integer that `JSON.parse` rounds.
 */
export const externalIdOf = (link: string) =>
  /\/(?:jdp|desc)\/(-?\d+)/.exec(link)?.[1] ?? link;

const jobSchema = z.object({
  title: z.string(),
  link: z.string(),
  snippet: z.string().default(""),
  company: z.string().default(""),
  location: z.string().default(""),
  salary: z.string().default(""),
  source: z.string().default(""),
  updated: z.string().default(""),
});

type Job = z.infer<typeof jobSchema>;

const answerSchema = z.object({ jobs: z.array(jobSchema).default([]) });

/** The excerpt as text: no HTML, `…` where Jooble cut the offer. */
export function excerptOf(snippet: string): string {
  const text = parse(snippet)
    .textContent.replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\r?\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n");
  const parts = text
    .split(/(?:\s*\.\.\.\s*)+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length === 0) return "";
  const cutBefore = /^\s*\.\.\./.test(text) ? "… " : "";
  const cutAfter = /\.\.\.\s*$/.test(text) ? " …" : "";
  return `${cutBefore}${parts.join(" … ")}${cutAfter}`;
}

const day = z.iso.date();

/** An offer of the API as our Offer: the excerpt, then where and from whom. */
function offerOf(job: Job): Offer {
  const lines = [
    excerptOf(job.snippet),
    "",
    ...(job.location.trim() ? [`Lieu : ${job.location.trim()}`] : []),
    ...(job.salary.trim() ? [`Salaire : ${job.salary.trim()}`] : []),
    ...(job.source.trim() ? [`Publiée sur ${job.source.trim()}`] : []),
  ];
  const posted = job.updated.slice(0, 10);
  const company = parse(job.company).textContent.trim();
  return {
    text: lines.join("\n").trim(),
    title: parse(job.title).textContent.trim(),
    ...(company ? { company } : {}),
    ...(day.safeParse(posted).success ? { postedAt: posted } : {}),
    // The API gives only the offers still open.
    closed: false,
  };
}

/** The Connecteur of Jooble, with the key of its API. */
export function joobleConnecteur({
  apiKey,
  fetch,
  now = () => new Date(),
}: {
  apiKey: string;
  fetch: typeof globalThis.fetch;
  now?: () => Date;
}): Connecteur {
  /** The offers listed, read again by `detail` without a request. */
  const listed = new Map<string, Offer>();

  return {
    plateforme: "Jooble",
    maxPages: 1,
    detailRequest: false,
    excerptOnly: true,

    async list(criteria): Promise<Listed> {
      try {
        const response = await fetch(apiUrl(apiKey), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(requestBody(criteria, now())),
          signal: AbortSignal.timeout(15_000),
        });
        if (response.status === 401 || response.status === 403) {
          return {
            ok: false,
            kind: "refused",
            reason: `Jooble refuse la clé de l'API (${response.status}).`,
          };
        }
        if (response.status === 429) {
          return {
            ok: false,
            kind: "refused",
            reason: "Jooble refuse les requêtes (429).",
          };
        }
        if (response.status !== 200) {
          return {
            ok: false,
            kind: "failed",
            reason: `Réponse ${response.status}.`,
          };
        }
        const { jobs } = answerSchema.parse(await response.json());
        return {
          ok: true,
          cards: jobs.map((job): Card => {
            const externalId = externalIdOf(job.link);
            const read = offerOf(job);
            listed.set(externalId, read);
            return {
              externalId,
              url: job.link,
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
      if (!offer) {
        return {
          ok: false,
          kind: "failed",
          reason: "L'offre n'est plus dans la liste de Jooble.",
        };
      }
      return { ok: true, offer };
    },
  };
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
