import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  canonicalUrl,
  linkedinConnecteur,
  listUrl,
  parseDetail,
  parseList,
} from "@/search/connectors/linkedin";
import type { Criteria } from "@/search/criteria";

const fixture = (name: string) =>
  readFileSync(join(import.meta.dirname, "../fixtures/linkedin", name), "utf8");

const criteria: Criteria = {
  keywords: "développeur web",
  location: {
    kind: "commune",
    name: "Perpignan",
    insee: "66136",
    departement: "66",
  },
  radiusKm: 40,
  contracts: ["cdi", "cdd"],
  workModes: ["remote", "hybrid"],
  maxAge: "day",
  excludedWords: [],
  excludedCompanies: [],
};

const card = {
  externalId: "4483064991",
  url: canonicalUrl("4483064991"),
  title: "Stage - Développeur Logiciel",
  postedAt: "2026-10-29",
};

describe("le Connecteur LinkedIn", () => {
  it("traduit les critères dans l'adresse de la recherche", () => {
    const url = new URL(listUrl(criteria, 25));

    expect(Object.fromEntries(url.searchParams)).toEqual({
      keywords: "développeur web",
      location: "Perpignan",
      // 40 km: 25 miles, the nearest distance LinkedIn offers.
      distance: "25",
      f_TPR: "r86400",
      f_WT: "2,3",
      f_JT: "F,C,T",
      start: "25",
    });
  });

  it("France entière : ni rayon, ni contrat, ni mode de travail s'ils sont libres", () => {
    const url = new URL(
      listUrl(
        {
          ...criteria,
          location: { kind: "france" },
          contracts: [],
          workModes: [],
          maxAge: "week",
        },
        0,
      ),
    );

    expect(Object.fromEntries(url.searchParams)).toEqual({
      keywords: "développeur web",
      location: "France",
      f_TPR: "r604800",
      start: "0",
    });
  });

  it("lit les cartes d'une page de la recherche", () => {
    expect(parseList(fixture("list.html"))).toEqual([
      {
        externalId: "4483064991",
        url: "https://www.linkedin.com/jobs/view/4483064991",
        // Escaped twice by LinkedIn, decoded twice.
        title: "Stage - Développeur Logiciel & Solutions IA (F/H) - PERPIGNAN",
        company: "BPCE Solutions informatiques",
        postedAt: "2026-10-29",
      },
    ]);
    expect(parseList("")).toEqual([]);
  });

  it("lit le texte d'une offre ouverte", () => {
    const detailed = parseDetail(fixture("detail-open.html"), card);

    expect(detailed).toMatchObject({
      ok: true,
      offer: {
        title: "Stage - Développeur Logiciel & Solutions IA (F/H) - PERPIGNAN",
        company: "BPCE Solutions informatiques",
        postedAt: "2026-10-29",
        closed: false,
      },
    });
    if (!detailed.ok) throw new Error("L'offre est lue.");
    expect(detailed.offer.text).toContain(
      "BPCE Solutions informatiques, c’est un acteur IT de référence",
    );
    expect(detailed.offer.text).not.toContain("<br>");
  });

  it("repère une offre qui n'accepte plus de candidatures", () => {
    expect(parseDetail(fixture("detail-closed.html"), card)).toMatchObject({
      ok: true,
      offer: { closed: true },
    });
  });

  it("une page de connexion est un refus", () => {
    expect(parseDetail(fixture("authwall.html"), card)).toMatchObject({
      ok: false,
      kind: "refused",
    });
  });

  it("429 et 999 sont des refus ; une erreur réseau, un échec", async () => {
    const answering = (status: number) =>
      linkedinConnecteur(async () => ({ status, body: "" }));

    expect(await answering(429).list(criteria, 0)).toMatchObject({
      ok: false,
      kind: "refused",
    });
    expect(await answering(999).detail(card)).toMatchObject({
      ok: false,
      kind: "refused",
    });
    expect(await answering(400).list(criteria, 100)).toEqual({
      ok: true,
      cards: [],
    });
    const offline = linkedinConnecteur(async () => {
      throw new Error("fetch failed");
    });
    expect(await offline.detail(card)).toEqual({
      ok: false,
      kind: "failed",
      reason: "fetch failed",
    });
  });

  it("demande la page de l'offre par son identifiant", async () => {
    const asked: string[] = [];
    const connecteur = linkedinConnecteur(async (url) => {
      asked.push(url);
      return { status: 200, body: fixture("detail-open.html") };
    });

    await connecteur.detail(card);

    expect(asked).toEqual([
      "https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/4483064991",
    ]);
  });
});
