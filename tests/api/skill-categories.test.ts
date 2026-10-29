import { describe, expect, it } from "vitest";
import { GET as listSkillCategories } from "@/app/api/v1/skill-categories/route";
import { GET as listSkills } from "@/app/api/v1/skills/route";
import { assertConformsToSpec } from "./conformance";
import { apiRequest } from "./request";

type CategoryList = {
  meta: Record<string, unknown>;
  data: { id: string; label: string; symbol?: string; nature: string }[];
};

describe("GET /api/v1/skill-categories", () => {
  it("renvoie les Catégories dans l'ordre du site, avec leur Nature", async () => {
    const response = listSkillCategories(apiRequest("/skill-categories"));

    expect(response.status).toBe(200);
    const body: CategoryList = await response.json();
    assertConformsToSpec("/skill-categories", 200, "application/json", body);
    expect(body.meta).toEqual({ lang: "fr", count: 5 });
    expect(body.data).toEqual([
      {
        id: "frontend",
        label: "Frontend",
        symbol: "</>",
        nature: "skills",
        aliases: ["front", "front end"],
      },
      {
        id: "backend",
        label: "Backend",
        symbol: "{ }",
        nature: "skills",
        aliases: ["back", "back end"],
      },
      {
        id: "tooling",
        label: "Outillage",
        symbol: ">_",
        nature: "skills",
        aliases: ["outils", "tools"],
      },
      {
        id: "language",
        label: "Langues",
        symbol: "Aa",
        nature: "languages",
        aliases: [],
      },
      {
        id: "business",
        label: "Métier",
        symbol: "§",
        nature: "business",
        aliases: ["métiers"],
      },
    ]);
  });

  it("donne les libellés dans la langue demandée", async () => {
    const body: CategoryList = await listSkillCategories(
      apiRequest("/skill-categories?lang=en"),
    ).json();

    expect(body.data.map((category) => category.label)).toEqual([
      "Frontend",
      "Backend",
      "Tooling",
      "Languages",
      "Business",
    ]);
  });

  it("n'expose pas une Catégorie sans Compétence publique", async () => {
    // The fixtures' « fuite-categorie » only holds a private Skill.
    const body: CategoryList = await listSkillCategories(
      apiRequest("/skill-categories"),
    ).json();

    expect(body.data.map((category) => category.id)).not.toContain(
      "fuite-categorie",
    );
  });
});

describe("GET /api/v1/skills?category=", () => {
  it("refuse une Catégorie inconnue, en 400", async () => {
    const response = listSkills(apiRequest("/skills?category=inconnue"));

    expect(response.status).toBe(400);
  });
});
