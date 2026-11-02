import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  canonicalUrl,
  franceTravailConnecteur,
  listUrl,
  workModeOf,
} from "@/search/connectors/france-travail";
import type { Criteria } from "@/search/criteria";

const answer = readFileSync(
  join(import.meta.dirname, "../fixtures/france-travail/search.json"),
  "utf8",
);

const criteria: Criteria = {
  keywords: "développeur web",
  location: {
    kind: "commune",
    name: "Perpignan",
    insee: "66136",
    departement: "66",
  },
  radiusKm: 30,
  contracts: ["cdi"],
  workModes: [],
  maxAge: "week",
  excludedWords: [],
  excludedCompanies: [],
};

/** A fake France Travail: a token, then `search` for the search; every request kept. */
function fakeApi(search: () => Response, token = () => tokenResponse()) {
  const asked: { url: string; init?: RequestInit }[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = String(input);
    asked.push({ url, ...(init ? { init } : {}) });
    return url.includes("access_token") ? token() : search();
  };
  const connecteur = franceTravailConnecteur({
    clientId: "id-de-test",
    clientSecret: "secret-de-test",
    fetch,
  });
  return { connecteur, asked };
}

const tokenResponse = () =>
  Response.json({ access_token: "jeton", expires_in: 1499 });

describe("le Connecteur France Travail", () => {
  it("traduit les critères dans la recherche : commune INSEE, rayon en km, ancienneté", () => {
    const url = new URL(listUrl(criteria, 0));

    expect(Object.fromEntries(url.searchParams)).toEqual({
      motsCles: "développeur web",
      publieeDepuis: "7",
      range: "0-149",
      commune: "66136",
      distance: "30",
    });
    expect(
      new URL(
        listUrl({ ...criteria, location: { kind: "france" } }, 0),
      ).searchParams.has("commune"),
    ).toBe(false);
  });

  it("demande un jeton une fois, puis lit les offres de la réponse, sans autre requête", async () => {
    const { connecteur, asked } = fakeApi(
      () => new Response(answer, { status: 206 }),
    );

    const listed = await connecteur.list(criteria, 0);
    await connecteur.list(criteria, 150);

    expect(
      asked.filter(({ url }) => url.includes("access_token")),
    ).toHaveLength(1);
    const token = asked[0]?.init?.body;
    expect(String(token)).toContain("grant_type=client_credentials");
    expect(String(token)).toContain("scope=api_offresdemploiv2+o2dsoffre");
    expect(listed).toEqual({
      ok: true,
      cards: [
        {
          externalId: "201ABCD",
          url: canonicalUrl("201ABCD"),
          title: "Développeur web (H/F)",
          company: "AGENCE CATALANE",
          postedAt: "2026-11-01",
        },
        {
          externalId: "201EFGH",
          url: canonicalUrl("201EFGH"),
          title: "Développeur full stack en alternance",
          postedAt: "2026-11-01",
        },
      ],
    });

    const before = asked.length;
    expect(
      await connecteur.detail({
        externalId: "201ABCD",
        url: canonicalUrl("201ABCD"),
        title: "Développeur web (H/F)",
      }),
    ).toMatchObject({
      ok: true,
      offer: { contract: "cdi", workMode: "hybrid", closed: false },
    });
    expect(
      await connecteur.detail({
        externalId: "201EFGH",
        url: canonicalUrl("201EFGH"),
        title: "Développeur full stack en alternance",
      }),
    ).toMatchObject({
      ok: true,
      offer: { contract: "alternance", workMode: "on-site" },
    });
    expect(asked).toHaveLength(before);
  });

  it("204 : aucune offre ; 429 et des identifiants refusés : un refus", async () => {
    expect(
      await fakeApi(() => new Response(null, { status: 204 })).connecteur.list(
        criteria,
        0,
      ),
    ).toEqual({ ok: true, cards: [] });
    expect(
      await fakeApi(() => new Response(null, { status: 429 })).connecteur.list(
        criteria,
        0,
      ),
    ).toMatchObject({ ok: false, kind: "refused" });
    expect(
      await fakeApi(
        () => new Response(answer),
        () => new Response("{}", { status: 401 }),
      ).connecteur.list(criteria, 0),
    ).toMatchObject({ ok: false, kind: "refused" });
  });

  it("lit le mode de travail dans le texte de l'offre", () => {
    expect(workModeOf("Poste en télétravail complet.")).toBe("remote");
    expect(workModeOf("Full remote possible")).toBe("remote");
    expect(workModeOf("2 jours de teletravail par semaine")).toBe("hybrid");
    expect(workModeOf("Poste basé à Perpignan.")).toBe("on-site");
  });
});
