import { setTimeout } from "node:timers/promises";
import { foldName } from "../generator/plateforme.ts";
import { connecteurs } from "./connectors/index.ts";
import type { Connecteur } from "./connectors/types.ts";

/** Headers of an ordinary browser, without cookies: no account is ever used (ADR 0010). */
const headers = {
  "User-Agent":
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
};

const fetchPage = async (url: string) => {
  const response = await fetch(url, {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  });
  return { status: response.status, body: await response.text() };
};

/**
 * A LinkedIn without network, for the tests (`SEARCH_CONNECTORS=demo`): one open
 * offer for a Profil de recherche whose keywords say « démo », none for the others.
 */
const demoLinkedin: Connecteur = {
  plateforme: "LinkedIn",
  maxPages: 1,
  detailRequest: true,
  async list(criteria) {
    if (!foldName(criteria.keywords).includes("demo")) {
      return { ok: true, cards: [] };
    }
    const id = `demo-${foldName(criteria.keywords).replaceAll(/\W+/g, "-")}`;
    return {
      ok: true,
      cards: [
        {
          externalId: id,
          url: `https://www.linkedin.com/jobs/view/${id}`,
          title: `Développeuse ${criteria.keywords}`,
          company: "Initech",
        },
      ],
    };
  },
  async detail(card) {
    return {
      ok: true,
      offer: {
        text: `${card.title} chez Initech. Télétravail complet.`,
        title: card.title,
        company: "Initech",
        closed: false,
      },
    };
  },
};

const demo = process.env.SEARCH_CONNECTORS === "demo";

/** The Connecteurs a real Recherche uses: over the network, or the demo of the tests. */
export const liveConnecteurs = (): Connecteur[] =>
  demo ? [demoLinkedin] : connecteurs(fetchPage);

/**
 * From 2 to 5 seconds between two requests to a Plateforme, as a person would; in the
 * demo, long enough to see a Recherche running.
 */
export const livePause = () =>
  setTimeout(demo ? 1500 : 2000 + Math.random() * 3000);
