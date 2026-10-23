import { describe, expect, it } from "vitest";
import { GET as getExperience } from "@/app/api/v1/experiences/[id]/route";
import { GET as listExperiences } from "@/app/api/v1/experiences/route";
import { assertConformsToSpec } from "./conformance";
import { apiRequest, routeContext } from "./request";

type ExperienceList = {
  meta: Record<string, unknown>;
  data: {
    id: string;
    domain: string;
    period: { start: string; end: string | null };
    skills: { id: string; label: string }[];
  }[];
};

const list = async (query = ""): Promise<ExperienceList> =>
  listExperiences(apiRequest(`/experiences${query}`)).json();

describe("GET /api/v1/experiences", () => {
  it("renvoie tout le parcours, de la plus récente à la plus ancienne", async () => {
    const response = listExperiences(apiRequest("/experiences"));

    expect(response.status).toBe(200);
    const body: ExperienceList = await response.json();
    assertConformsToSpec("/experiences", 200, "application/json", body);
    expect(body.data.map((experience) => experience.id)).toEqual([
      "elloha",
      "gdd-keller-williams",
      "pret-a-tourner",
      "socagest",
      "agence-du-soleil",
      "media-wave-store",
      "dgfip",
      "toulouse-metropole",
      "cemoi",
    ]);
    expect(body.meta).toEqual({ lang: "fr", count: 9 });
  });

  it("marque l'Expérience en cours d'une fin à null", async () => {
    const [current] = (await list()).data;

    expect(current?.period).toEqual({ start: "2025-03", end: null });
  });

  it("filtre par domaine", async () => {
    const body = await list("?domain=tech");

    expect(body.meta).toEqual({ lang: "fr", domain: "tech", count: 3 });
    expect(body.data.every((experience) => experience.domain === "tech")).toBe(
      true,
    );
  });

  it("filtre par Compétence", async () => {
    const body = await list("?skill=customer-relations");

    expect(body.data.map((experience) => experience.id)).toEqual([
      "agence-du-soleil",
      "media-wave-store",
    ]);
  });

  it("combine les filtres", async () => {
    const body = await list("?domain=tech&skill=symfony");

    expect(body.data.map((experience) => experience.id)).toEqual([
      "gdd-keller-williams",
      "pret-a-tourner",
    ]);
  });

  it("répond 400 pour un domaine ou une Compétence inconnus", async () => {
    const domain = listExperiences(apiRequest("/experiences?domain=space"));
    const skill = listExperiences(apiRequest("/experiences?skill=cobol"));

    expect(domain.status).toBe(400);
    expect((await domain.json()).errors[0]).toMatchObject({
      parameter: "domain",
      allowed: ["tech", "legal", "real-estate", "admin", "retail", "industry"],
    });
    expect(skill.status).toBe(400);
    expect((await skill.json()).errors[0].allowed).toContain("react");
  });
});

describe("GET /api/v1/experiences/{id}", () => {
  it("renvoie l'Expérience demandée, avec ses missions et ses Compétences", async () => {
    const response = await getExperience(
      apiRequest("/experiences/gdd-keller-williams"),
      routeContext({ id: "gdd-keller-williams" }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    assertConformsToSpec("/experiences/{id}", 200, "application/json", body);
    expect(body).toMatchObject({
      title: "Développeuse web fullstack et mobile",
      employer: { name: "GDD – Keller Williams", location: "Perpignan" },
      period: { start: "2023-02", end: "2025-02" },
      domain: "tech",
    });
    expect(body.missions).toContain("Application mobile React Native");
    expect(body.skills).toContainEqual({
      id: "react-native",
      label: "React Native",
    });
  });

  it("indique les Expériences voisines dans le parcours, en boucle", async () => {
    const detail = async (id: string) =>
      (
        await getExperience(
          apiRequest(`/experiences/${id}`),
          routeContext({ id }),
        )
      ).json();

    const gdd = await detail("gdd-keller-williams");
    expect(gdd.previous).toEqual({
      id: "elloha",
      title: "Développeuse web et mobile frontend",
    });
    expect(gdd.next).toEqual({
      id: "pret-a-tourner",
      title: "Développeuse web frontend (stage)",
    });
    expect((await detail("elloha")).previous?.id).toBe("cemoi");
    expect((await detail("cemoi")).next?.id).toBe("elloha");
  });

  it("répond 404 en listant les identifiants existants", async () => {
    const response = await getExperience(
      apiRequest("/experiences/nasa"),
      routeContext({ id: "nasa" }),
    );

    expect(response.status).toBe(404);
    expect((await response.json()).available).toContain("elloha");
  });
});
