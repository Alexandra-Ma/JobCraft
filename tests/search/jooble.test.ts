import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  excerptOf,
  externalIdOf,
  joobleConnecteur,
  radiusOf,
  requestBody,
} from "@/search/connectors/jooble";
import type { Criteria } from "@/search/criteria";

/** A real answer of the API, on 2026-11-05: « développeur react », Lyon, 40 km. */
const answer = readFileSync(
  join(import.meta.dirname, "../fixtures/jooble/search.json"),
  "utf8",
);

const criteria: Criteria = {
  keywords: "développeur react",
  location: {
    kind: "commune",
    name: "Lyon",
    insee: "69123",
    departement: "69",
  },
  radiusKm: 30,
  contracts: [],
  workModes: [],
  maxAge: "week",
  excludedWords: [],
  excludedCompanies: [],
};

/** 2026-11-05 at 0:30 in Paris, still 2026-11-04 in UTC. */
const today = new Date("2026-11-04T23:30:00Z");

/** A fake Jooble: `search` answers; every request kept. */
function fakeApi(search: () => Response) {
  const asked: { url: string; init?: RequestInit }[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    asked.push({ url: String(input), ...(init ? { init } : {}) });
    return search();
  };
  const connecteur = joobleConnecteur({
    apiKey: "cle-de-test",
    fetch,
    now: () => today,
  });
  return { connecteur, asked };
}

describe("le Connecteur Jooble", () => {
  it("traduit les critères : commune et rayon reconnu, date à Paris, une page de 50", () => {
    expect(requestBody(criteria, today)).toEqual({
      keywords: "développeur react",
      location: "Lyon",
      radius: "40",
      datecreatedfrom: "2026-10-29",
      page: "1",
      ResultOnPage: "50",
    });
    expect(
      requestBody(
        { ...criteria, location: { kind: "france" }, maxAge: "day" },
        today,
      ),
    ).toEqual({
      keywords: "développeur react",
      location: "France",
      datecreatedfrom: "2026-11-04",
      page: "1",
      ResultOnPage: "50",
    });
  });

  it("arrondit le rayon à celui que Jooble connaît juste au-dessus, 80 km au plus", () => {
    expect([0, 3, 4, 10, 16, 20, 26, 40, 50, 80, 200].map(radiusOf)).toEqual([
      0, 4, 4, 16, 16, 26, 26, 40, 80, 80, 80,
    ]);
  });

  it("lit l'identifiant dans le lien, sans l'arrondir", () => {
    expect(externalIdOf("https://fr.jooble.org/jdp/-1655225753497193432")).toBe(
      "-1655225753497193432",
    );
    expect(externalIdOf("https://fr.jooble.org/desc/1547431561363654486")).toBe(
      "1547431561363654486",
    );
  });

  it("nettoie l'extrait : sans HTML, coupures marquées", () => {
    expect(
      excerptOf(
        "&nbsp;...on recherche un <b>React </b>dev...&nbsp;&nbsp;...les <b>développeurs </b>participent...&nbsp;",
      ),
    ).toBe("… on recherche un React dev … les développeurs participent …");
    expect(excerptOf("Une offre entière.")).toBe("Une offre entière.");
  });

  it("lit les offres de la réponse, sans autre requête pour leur détail", async () => {
    const { connecteur, asked } = fakeApi(
      () => new Response(answer, { status: 200 }),
    );

    const listed = await connecteur.list(criteria, 0);

    expect(asked).toHaveLength(1);
    expect(asked[0]?.url).toBe("https://fr.jooble.org/api/cle-de-test");
    expect(asked[0]?.init?.method).toBe("POST");
    expect(listed).toEqual({
      ok: true,
      cards: [
        {
          externalId: "-1655225753497193432",
          url: "https://fr.jooble.org/jdp/-1655225753497193432",
          title: "Développeur Full Stack Node.js / React F/H",
          company: "Stormshield",
          postedAt: "2026-11-02",
        },
        {
          externalId: "-5779557908078970159",
          url: "https://fr.jooble.org/desc/-5779557908078970159",
          title: "Développeur Front React & TypeScript Confirmé - F/H/X",
          company: "EFFEKTIV",
          postedAt: "2026-11-05",
        },
        {
          externalId: "1547431561363654486",
          url: "https://fr.jooble.org/jdp/1547431561363654486",
          title: "Développeur.se Java",
          company: "Norsys",
          postedAt: "2026-11-03",
        },
      ],
    });

    const detailed = await connecteur.detail({
      externalId: "-5779557908078970159",
      url: "https://fr.jooble.org/desc/-5779557908078970159",
      title: "Développeur Front React & TypeScript Confirmé - F/H/X",
    });
    expect(asked).toHaveLength(1);
    expect(detailed).toMatchObject({ ok: true, offer: { closed: false } });
    if (!detailed.ok) throw new Error(detailed.reason);
    expect(detailed.offer.contracts).toBeUndefined();
    expect(detailed.offer.workModes).toBeUndefined();
    expect(detailed.offer.text).toMatch(
      /^… sein de l'équipe Votre environnement/,
    );
    expect(detailed.offer.text).toContain(
      "Lieu : Lyon\nSalaire : 45k € a 60k €/an\nPubliée sur pmejob.fr",
    );
    expect(detailed.offer.text).not.toMatch(/<b>|&nbsp;/);
  });

  it("une clé refusée et 429 : un refus ; le reste : un échec", async () => {
    for (const status of [401, 403, 429]) {
      expect(
        await fakeApi(() => new Response("", { status })).connecteur.list(
          criteria,
          0,
        ),
      ).toMatchObject({ ok: false, kind: "refused" });
    }
    expect(
      await fakeApi(() => new Response("", { status: 500 })).connecteur.list(
        criteria,
        0,
      ),
    ).toMatchObject({ ok: false, kind: "failed" });
    expect(
      await fakeApi(() => new Response("<html>")).connecteur.list(criteria, 0),
    ).toMatchObject({ ok: false, kind: "failed" });
  });

  it("ne donne qu'un extrait (ADR 0014)", () => {
    expect(fakeApi(() => new Response(answer)).connecteur.excerptOnly).toBe(
      true,
    );
  });
});
