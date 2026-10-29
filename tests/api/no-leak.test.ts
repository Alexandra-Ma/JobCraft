import { describe, expect, it } from "vitest";
import { GET as getContact } from "@/app/api/v1/contact/route";
import { GET as listEducation } from "@/app/api/v1/education/route";
import { GET as getExperience } from "@/app/api/v1/experiences/[id]/route";
import { GET as listExperiences } from "@/app/api/v1/experiences/route";
import { GET as getOpenApi } from "@/app/api/v1/openapi.json/route";
import { GET as getProfile } from "@/app/api/v1/profile/route";
import { GET as getProject } from "@/app/api/v1/projects/[id]/route";
import { GET as listProjects } from "@/app/api/v1/projects/route";
import { GET as getResume } from "@/app/api/v1/resume/route";
import { GET as getJsonResume } from "@/app/api/v1/resume.json/route";
import { GET as listSkillCategories } from "@/app/api/v1/skill-categories/route";
import { GET as getSkill } from "@/app/api/v1/skills/[id]/route";
import { GET as listSkills } from "@/app/api/v1/skills/route";
import { corpusStore } from "@/corpus/store";
import { apiRequest, routeContext } from "./request";

// Voir `tests/fixtures/private.ts` : tout ce qui est privé contient « fuite ».
const leak = /fuite/i;
const yaml = { Accept: "application/yaml" };
const complete = corpusStore().readComplete();

type Call = readonly [path: string, response: Response | Promise<Response>];

/** Chaque Route publique, en JSON et en YAML quand elle sait les servir, et chaque élément public. */
const responses = (): Call[] => [
  ...[{}, yaml].flatMap((headers) => [
    ["/profile", getProfile(apiRequest("/profile", headers))] as const,
    [
      "/experiences",
      listExperiences(apiRequest("/experiences", headers)),
    ] as const,
    ["/skills", listSkills(apiRequest("/skills", headers))] as const,
    [
      "/skill-categories",
      listSkillCategories(apiRequest("/skill-categories", headers)),
    ] as const,
    ["/education", listEducation(apiRequest("/education", headers))] as const,
    ["/projects", listProjects(apiRequest("/projects", headers))] as const,
    ["/contact", getContact(apiRequest("/contact", headers))] as const,
    ["/resume", getResume(apiRequest("/resume", headers))] as const,
  ]),
  ["/resume?lang=en", getResume(apiRequest("/resume?lang=en"))],
  ["/resume.json", getJsonResume(apiRequest("/resume.json"))],
  ["/openapi.json", getOpenApi(apiRequest("/openapi.json"))],
  ...complete.experiences
    .filter((entry) => entry.visibility === "public")
    .map(
      ({ id }): Call => [
        `/experiences/${id}`,
        getExperience(apiRequest(`/experiences/${id}`), routeContext({ id })),
      ],
    ),
  ...complete.skills
    .filter((entry) => entry.visibility === "public")
    .map(
      ({ id }): Call => [
        `/skills/${id}`,
        getSkill(apiRequest(`/skills/${id}`), routeContext({ id })),
      ],
    ),
  ...complete.projects
    .filter((entry) => entry.visibility === "public")
    .map(
      ({ id }): Call => [
        `/projects/${id}`,
        getProject(apiRequest(`/projects/${id}`), routeContext({ id })),
      ],
    ),
];

describe("Visibilité : rien de privé ne sort par l'API publique", () => {
  it("le Corpus de test contient bien des éléments et des champs privés", () => {
    expect(JSON.stringify(complete)).toMatch(leak);
  });

  it.each(responses())("%s", async (_path, response) => {
    const body = await (await response).text();

    expect((await response).status).toBe(200);
    expect(body).not.toMatch(leak);
  });

  it.each([
    ["/experiences/fuite-experience", getExperience, "fuite-experience"],
    ["/skills/fuite-competence", getSkill, "fuite-competence"],
    ["/projects/fuite-projet", getProject, "fuite-projet"],
  ] as const)("%s répond 404, sans citer d'autre élément privé", async (path, get, id) => {
    const response = await get(apiRequest(path), routeContext({ id }));
    const { available } = await response.json();

    expect(response.status).toBe(404);
    expect(JSON.stringify(available)).not.toMatch(leak);
  });
});
