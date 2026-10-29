import resumeSchema from "@jsonresume/schema/schema.json" with { type: "json" };
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { GET as getResume } from "@/app/api/v1/resume/route";
import { GET as getJsonResume } from "@/app/api/v1/resume.json/route";
import { assertConformsToSpec } from "./conformance";
import { apiRequest } from "./request";

describe("GET /api/v1/resume", () => {
  it("réunit tout le CV en une réponse conforme à la spec", async () => {
    const response = getResume(apiRequest("/resume"));

    expect(response.status).toBe(200);
    const body = await response.json();
    assertConformsToSpec("/resume", 200, "application/json", body);
    expect(Object.keys(body)).toEqual([
      "profile",
      "experiences",
      "skills",
      "skillCategories",
      "education",
      "projects",
      "contact",
    ]);
    expect(body.profile.name).toBe("Alexandra Masvidal");
    expect(body.experiences).toHaveLength(9);
    expect(body.education).toHaveLength(2);
    expect(body.projects).toHaveLength(4);
    expect(body.contact.email).toBe("alexandra@mv-dev.fr");
  });

  it("se sert aussi en YAML", async () => {
    const response = getResume(
      apiRequest("/resume", { Accept: "application/yaml" }),
    );

    expect(response.headers.get("Content-Type")).toContain("application/yaml");
    expect(parse(await response.text()).profile.name).toBe(
      "Alexandra Masvidal",
    );
  });
});

describe("GET /api/v1/resume.json", () => {
  const ajv = new Ajv({ strict: false, allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(resumeSchema);

  it("renvoie un document valide au schéma JSON Resume", async () => {
    const response = getJsonResume(apiRequest("/resume.json"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(validate(body), ajv.errorsText(validate.errors)).toBe(true);
    expect(body.basics).toMatchObject({
      name: "Alexandra Masvidal",
      label: "Développeuse frontend",
      email: "alexandra@mv-dev.fr",
      url: "https://alexandra.mv-dev.fr",
    });
    expect(body.work[0]).toMatchObject({
      name: "elloha",
      startDate: "2025-03",
    });
    expect(body.work[0].endDate).toBeUndefined();
    // One group per category of know-how or business, named by its label; languages apart.
    expect(body.skills.map((group: { name: string }) => group.name)).toEqual([
      "Frontend",
      "Backend",
      "Outillage",
      "Métier",
    ]);
    expect(body.languages).toEqual([
      { language: "Anglais", fluency: "B2 (Intermédiaire avancé)" },
      { language: "Espagnol", fluency: "B2 (Intermédiaire avancé)" },
    ]);
  });

  it("reste en JSON quel que soit l'en-tête Accept", () => {
    const response = getJsonResume(
      apiRequest("/resume.json", { Accept: "application/yaml" }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/json");
  });

  it("valide aussi ses paramètres", () => {
    const response = getJsonResume(apiRequest("/resume.json?lang=de"));

    expect(response.status).toBe(400);
  });
});
