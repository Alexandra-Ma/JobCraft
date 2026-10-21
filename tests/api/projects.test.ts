import { describe, expect, it } from "vitest";
import { GET as getProject } from "@/app/api/v1/projects/[id]/route";
import { GET as listProjects } from "@/app/api/v1/projects/route";
import { GET as getSkill } from "@/app/api/v1/skills/[id]/route";
import { assertConformsToSpec } from "./conformance";
import { apiRequest, routeContext } from "./request";

type ProjectList = {
  meta: Record<string, unknown>;
  data: { id: string; status: string }[];
};

const list = async (query = ""): Promise<ProjectList> =>
  listProjects(apiRequest(`/projects${query}`)).json();

const detail = (id: string) =>
  getProject(apiRequest(`/projects/${id}`), routeContext({ id }));

describe("GET /api/v1/projects", () => {
  it("renvoie les Projets, dans l'ordre choisi", async () => {
    const response = listProjects(apiRequest("/projects"));

    expect(response.status).toBe(200);
    const body: ProjectList = await response.json();
    assertConformsToSpec("/projects", 200, "application/json", body);
    expect(body.data.map((project) => project.id)).toEqual([
      "ce-site",
      "refonte-saas-elloha",
      "generateur-sites-agents",
      "suivi-maraudes",
    ]);
    expect(body.meta).toEqual({ lang: "fr", count: 4 });
  });

  it("filtre par statut", async () => {
    const body = await list("?status=live");

    expect(body.meta).toMatchObject({ status: "live", count: 2 });
    expect(body.data.map((project) => project.id)).toEqual([
      "refonte-saas-elloha",
      "generateur-sites-agents",
    ]);
  });

  it("filtre par Compétence", async () => {
    const body = await list("?skill=zod");

    expect(body.data.map((project) => project.id)).toEqual(["ce-site"]);
  });

  it("répond 400 pour un statut inconnu", async () => {
    const response = listProjects(apiRequest("/projects?status=abandoned"));

    expect(response.status).toBe(400);
    expect((await response.json()).errors[0]).toMatchObject({
      parameter: "status",
      allowed: ["live", "delivered", "in-progress"],
    });
  });
});

describe("GET /api/v1/projects/{id}", () => {
  it("renvoie l'étude de cas, avec son cadre et ses voisins", async () => {
    const response = await detail("refonte-saas-elloha");

    expect(response.status).toBe(200);
    const body = await response.json();
    assertConformsToSpec("/projects/{id}", 200, "application/json", body);
    expect(body).toMatchObject({
      title: "Refonte du SaaS elloha",
      status: "live",
      setting: {
        type: "experience",
        experience: { id: "elloha", employer: "elloha" },
      },
      previous: { id: "ce-site", title: "Ce site" },
      next: {
        id: "generateur-sites-agents",
        title: "Générateur de sites pour agents immobiliers KW",
      },
    });
  });

  it("décrit un cadre libre", async () => {
    const body = await (await detail("suivi-maraudes")).json();

    expect(body.setting).toEqual({ type: "other", label: "Bénévolat" });
  });

  it("fait boucler la navigation entre le premier et le dernier Projet", async () => {
    const first = await (await detail("ce-site")).json();
    const last = await (await detail("suivi-maraudes")).json();

    expect(first.previous).toEqual({
      id: "suivi-maraudes",
      title: "Application de suivi des maraudes",
    });
    expect(last.next).toEqual({ id: "ce-site", title: "Ce site" });
  });

  it("signale un contenu provisoire", async () => {
    const body = await (await detail("ce-site")).json();

    expect(body.draft).toBe(true);
  });

  it("signale le Projet mis en avant", async () => {
    expect((await (await detail("refonte-saas-elloha")).json()).featured).toBe(
      true,
    );
    expect((await (await detail("ce-site")).json()).featured).toBeUndefined();
  });

  it("répond 404 en listant les Projets existants", async () => {
    const response = await detail("portfolio-2019");

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      instance: "/api/v1/projects/portfolio-2019",
      available: [
        "ce-site",
        "refonte-saas-elloha",
        "generateur-sites-agents",
        "suivi-maraudes",
      ],
    });
  });
});

describe("Compétences et Projets", () => {
  it("/skills/{id} liste les Projets qui mobilisent la Compétence", async () => {
    const response = await getSkill(
      apiRequest("/skills/playwright"),
      routeContext({ id: "playwright" }),
    );

    expect((await response.json()).projects).toEqual([
      { id: "ce-site", title: "Ce site" },
      { id: "refonte-saas-elloha", title: "Refonte du SaaS elloha" },
    ]);
  });
});
