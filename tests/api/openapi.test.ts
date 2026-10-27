import { Validator } from "@seriousme/openapi-schema-validator";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/v1/openapi.json/route";
import { apiRequest } from "./request";

describe("GET /api/v1/openapi.json", () => {
  it("renvoie une spec OpenAPI 3.1 valide", async () => {
    const response = GET(apiRequest("/openapi.json"));
    expect(response.status).toBe(200);
    const document = await response.json();

    const result = await new Validator().validate(document);

    expect(result.errors ?? []).toEqual([]);
    expect(result.valid).toBe(true);
    expect(document.openapi).toBe("3.1.0");
  });

  it("décrit la Route /profile, ses deux formats et l'erreur 406", async () => {
    const document = await GET(apiRequest("/openapi.json")).json();
    const operation = document.paths["/profile"].get;

    expect(operation.summary).toBe("Identité et accroche");
    expect(Object.keys(operation.responses["200"].content)).toEqual([
      "application/json",
      "application/yaml",
    ]);
    expect(Object.keys(operation.responses["406"].content)).toEqual([
      "application/problem+json",
    ]);
    expect(document.components.schemas.Problem).toBeDefined();
  });

  it("décrit les paramètres des Compétences", async () => {
    const document = await GET(apiRequest("/openapi.json")).json();
    const names = (path: string) =>
      document.paths[path].get.parameters.map(
        (parameter: { name: string; in: string }) =>
          `${parameter.in}:${parameter.name}`,
      );

    expect(names("/skills")).toEqual(["query:lang", "query:category"]);
    expect(names("/skills/{id}")).toEqual(["path:id", "query:lang"]);
  });
});
