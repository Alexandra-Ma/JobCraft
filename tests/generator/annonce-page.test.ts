import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  annonceLink,
  extractAnnonce,
  fetchAnnonce,
  isPrivateAddress,
} from "@/generator/annonce-page";

const fixture = (name: string) =>
  readFileSync(join(__dirname, "../fixtures/annonces", name), "utf8");

const html = (body: string, init: ResponseInit = {}) =>
  new Response(body, {
    status: 200,
    headers: { "content-type": "text/html" },
    ...init,
  });

/** A public address for every name, as a DNS would answer. */
const publicDns = async () => ["93.184.216.34"];

describe("Extraction d'une Annonce", () => {
  it("lit d'abord le JobPosting JSON-LD : texte, poste, entreprise, dates", () => {
    const page = extractAnnonce(fixture("json-ld.html"));

    expect(page).toMatchObject({
      extraction: "json-ld",
      title: "Développeuse Frontend React H/F",
      company: "Malt",
      postedAt: "2026-10-12",
      deadline: "2026-12-31",
    });
    expect(page?.text).toContain("Écrire des tests end-to-end avec Playwright");
    // The HTML of the description becomes text, a block per line.
    expect(page?.text).not.toContain("<li>");
    expect(page?.text.split("\n")).toContain("Missions");
  });

  it("sans JSON-LD, prend le texte principal, sans navigation ni scripts", () => {
    const page = extractAnnonce(fixture("page-text.html"));

    expect(page?.extraction).toBe("page-text");
    expect(page?.text).toContain("Développeuse Next.js (CDI)");
    expect(page?.text).toContain("Améliorer les performances");
    expect(page?.text).not.toContain("Toutes les offres");
    expect(page?.text).not.toContain("analytics");
    expect(page?.text).not.toContain("Mentions légales");
  });

  it("une page sans offre (connexion demandée) ne donne rien : il faut coller le texte", () => {
    expect(extractAnnonce(fixture("login-wall.html"))).toBeUndefined();
  });
});

describe("Lecture d'une Annonce par son lien", () => {
  it("lit la page d'un site public", async () => {
    const result = await fetchAnnonce("https://emplois.example/offre/42", {
      fetch: async () => html(fixture("json-ld.html")),
      resolve: publicDns,
    });

    expect(result).toMatchObject({ ok: true, page: { company: "Malt" } });
  });

  it("d'une recherche LinkedIn, lit l'offre ouverte et non la liste des résultats", async () => {
    const search =
      "https://www.linkedin.com/jobs/search-results/?currentJobId=4485352871&keywords=D%C3%A9veloppeur&geoId=106719766";
    expect(annonceLink(search)).toBe(
      "https://www.linkedin.com/jobs/view/4485352871/",
    );
    expect(
      annonceLink(
        "https://fr.linkedin.com/jobs/collections/recommended/?currentJobId=42",
      ),
    ).toBe("https://fr.linkedin.com/jobs/view/42/");

    const asked: string[] = [];
    await fetchAnnonce(search, {
      fetch: async (url) => {
        asked.push(String(url));
        return html(fixture("json-ld.html"));
      },
      resolve: publicDns,
    });
    expect(asked).toEqual(["https://www.linkedin.com/jobs/view/4485352871/"]);
  });

  it("garde tel quel le lien d'une offre", () => {
    for (const link of [
      "https://www.linkedin.com/jobs/view/4485352871/",
      "https://emplois.example/offre/42?currentJobId=7",
      "https://www.linkedin.com/jobs/search-results/?keywords=React",
    ]) {
      expect(annonceLink(link), link).toBe(link);
    }
  });

  it("refuse ce qui n'est pas http(s), les adresses privées ou locales", async () => {
    let fetched = 0;
    const fetch = async () => {
      fetched++;
      return html(fixture("json-ld.html"));
    };
    const privateDns = async () => ["192.168.1.10"];

    for (const [link, resolve] of [
      ["file:///etc/passwd", publicDns],
      ["ftp://emplois.example/offre", publicDns],
      ["http://127.0.0.1:3000/admin", publicDns],
      ["http://[::1]/", publicDns],
      ["http://169.254.169.254/latest/meta-data", publicDns],
      ["https://intranet.example/offre", privateDns],
      ["pas un lien", publicDns],
    ] satisfies [string, typeof publicDns][]) {
      const result = await fetchAnnonce(link, { fetch, resolve });
      expect(result.ok, link).toBe(false);
    }
    expect(fetched).toBe(0);
  });

  it("vérifie de nouveau l'adresse à chaque redirection", async () => {
    const result = await fetchAnnonce("https://emplois.example/offre/42", {
      fetch: async () =>
        new Response(null, {
          status: 302,
          headers: { location: "http://10.0.0.5/offre" },
        }),
      resolve: publicDns,
    });

    expect(result).toEqual({
      ok: false,
      reason: "Ce lien ne mène pas à un site public.",
    });
  });

  it("suit une redirection publique, mais pas sans fin", async () => {
    let calls = 0;
    const loop = await fetchAnnonce("https://emplois.example/a", {
      fetch: async () => {
        calls++;
        return new Response(null, {
          status: 301,
          headers: { location: "/b" },
        });
      },
      resolve: publicDns,
    });

    expect(loop.ok).toBe(false);
    expect(calls).toBe(4);
  });

  it("abandonne une page trop lourde ou en échec, et demande de coller le texte", async () => {
    const heavy = await fetchAnnonce("https://emplois.example/lourde", {
      fetch: async () => html("x".repeat(2_100_000)),
      resolve: publicDns,
    });
    const blocked = await fetchAnnonce("https://emplois.example/bloquee", {
      fetch: async () => html("Accès refusé", { status: 403 }),
      resolve: publicDns,
    });
    const down = await fetchAnnonce("https://emplois.example/panne", {
      fetch: async () => {
        throw new TypeError("fetch failed");
      },
      resolve: publicDns,
    });

    expect(heavy).toEqual({
      ok: false,
      reason: expect.stringContaining("trop lourde"),
    });
    for (const result of [blocked, down]) {
      expect(result).toEqual({
        ok: false,
        reason: expect.stringContaining("collez le texte"),
      });
    }
  });

  it("reconnaît les adresses qui ne sont pas sur le web public", () => {
    for (const address of [
      "10.1.2.3",
      "172.20.0.1",
      "100.64.0.1",
      "0.0.0.0",
      "::ffff:127.0.0.1",
      "fd12::1",
      "fe80::1",
    ]) {
      expect(isPrivateAddress(address), address).toBe(true);
    }
    for (const address of ["93.184.216.34", "2606:4700::6810:84e5"]) {
      expect(isPrivateAddress(address), address).toBe(false);
    }
  });
});
