import { describe, expect, it } from "vitest";
import { listSkills as listSkillsOf } from "@/api/resources/skills";
import { GET as getSkill } from "@/app/api/v1/skills/[id]/route";
import { GET as listSkills } from "@/app/api/v1/skills/route";
import { corpusStore } from "@/corpus/store";
import { assertConformsToSpec } from "./conformance";
import { apiRequest, routeContext } from "./request";

type SkillList = {
  meta: Record<string, unknown>;
  data: { id: string; label: string; category: string; level?: string }[];
};

describe("GET /api/v1/skills", () => {
  it("renvoie toutes les Compétences, rangées par catégorie", async () => {
    const response = listSkills(apiRequest("/skills"));

    expect(response.status).toBe(200);
    const body: SkillList = await response.json();
    assertConformsToSpec("/skills", 200, "application/json", body);
    expect(body.meta).toEqual({ lang: "fr", count: body.data.length });
    const categories = [...new Set(body.data.map((skill) => skill.category))];
    expect(categories).toEqual([
      "frontend",
      "backend",
      "tooling",
      "language",
      "business",
    ]);
  });

  it("filtre par catégorie et l'indique dans meta", async () => {
    const response = listSkills(apiRequest("/skills?category=language"));

    const body: SkillList = await response.json();
    expect(body.meta).toEqual({ lang: "fr", category: "language", count: 2 });
    expect(body.data).toEqual([
      { id: "english", label: "Anglais", category: "language", level: "B2" },
      { id: "spanish", label: "Espagnol", category: "language", level: "B2" },
    ]);
  });

  it("met les compétences métier au même niveau que les compétences tech", async () => {
    const body: SkillList = await listSkills(
      apiRequest("/skills?category=business"),
    ).json();

    expect(body.data.map((skill) => skill.label)).toEqual([
      "Juridique",
      "Droit de l'Union européenne",
      "Droit public",
      "Relation client",
      "Gestion administrative et financière de copropriétés",
      "Droit de la copropriété",
      "Organisation d'assemblées générales",
      "Coordination de travaux",
      "Gestion des sinistres",
      "Gestion locative saisonnière",
      "Gestion des réservations et encaissements",
      "Veille de marché et tarification dynamique",
      "Automatisation des processus",
      "Relations propriétaires et locataires",
    ]);
  });

  it("traduit les libellés quand la traduction existe", async () => {
    const body: SkillList = await listSkills(
      apiRequest("/skills?category=language&lang=en"),
    ).json();

    expect(body.data.map((skill) => skill.label)).toEqual([
      "English",
      "Spanish",
    ]);
  });

  it("répond 400 en problem+json pour une catégorie inconnue", async () => {
    const response = listSkills(apiRequest("/skills?category=cuisine"));

    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toBe(
      "application/problem+json",
    );
    const problem = await response.json();
    assertConformsToSpec("/skills", 400, "application/problem+json", problem);
    expect(problem).toMatchObject({
      type: "https://alexandra.mv-dev.fr/problems/invalid-parameter",
      status: 400,
      instance: "/api/v1/skills",
      errors: [
        {
          parameter: "category",
          received: "cuisine",
          allowed: ["frontend", "backend", "tooling", "language", "business"],
        },
      ],
    });
    expect(problem.detail).toContain("« category »");
  });

  it("vérifie le format demandé avant les paramètres", () => {
    const response = listSkills(
      apiRequest("/skills?category=cuisine", { Accept: "text/html" }),
    );

    expect(response.status).toBe(406);
  });
});

describe("GET /api/v1/skills/{id}", () => {
  it("renvoie la Compétence demandée", async () => {
    const response = await getSkill(
      apiRequest("/skills/react"),
      routeContext({ id: "react" }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    assertConformsToSpec("/skills/{id}", 200, "application/json", body);
    expect(body).toMatchObject({
      id: "react",
      label: "React",
      category: "frontend",
    });
  });

  it("indique les Expériences où la Compétence a été mise en œuvre, de la plus récente à la plus ancienne", async () => {
    const response = await getSkill(
      apiRequest("/skills/react"),
      routeContext({ id: "react" }),
    );

    const body = await response.json();
    expect(body.experiences).toEqual([
      {
        id: "elloha",
        title: "Développeuse web et mobile frontend",
        employer: "elloha",
      },
      {
        id: "gdd-keller-williams",
        title: "Développeuse web fullstack et mobile",
        employer: "GDD – Keller Williams",
      },
    ]);
  });

  it("répond 404 en listant les identifiants existants", async () => {
    const response = await getSkill(
      apiRequest("/skills/cobol"),
      routeContext({ id: "cobol" }),
    );

    expect(response.status).toBe(404);
    const problem = await response.json();
    assertConformsToSpec(
      "/skills/{id}",
      404,
      "application/problem+json",
      problem,
    );
    expect(problem).toMatchObject({
      status: 404,
      instance: "/api/v1/skills/cobol",
    });
    expect(problem.available).toContain("react");
  });
});

describe("Catégories de Compétences dans /skills", () => {
  it("donne les Catégories des Compétences listées, pour titrer les groupes", async () => {
    const body = await listSkills(
      apiRequest("/skills?category=language"),
    ).json();

    expect(body.categories).toEqual([
      {
        id: "language",
        label: "Langues",
        symbol: "Aa",
        nature: "languages",
        aliases: [],
      },
    ]);
  });

  it("donne le libellé de sa Catégorie avec une Compétence", async () => {
    const response = await getSkill(
      apiRequest("/skills/react?lang=en"),
      routeContext({ id: "react" }),
    );
    const body = await response.json();

    expect(body.categoryLabel).toBe("Frontend");
  });

  it("ne publie le niveau que pour une Catégorie de nature langues", () => {
    const corpus = corpusStore().readPublic();
    const withLevel = {
      ...corpus,
      skills: corpus.skills.map((skill) =>
        skill.id === "react" ? { ...skill, level: "C1" } : skill,
      ),
    };

    const { data } = listSkillsOf(withLevel, { lang: "fr" });

    expect(data.find((skill) => skill.id === "react")?.level).toBeUndefined();
    expect(data.find((skill) => skill.id === "english")?.level).toBe("B2");
  });
});
