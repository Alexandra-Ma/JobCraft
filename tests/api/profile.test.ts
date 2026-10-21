import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { GET } from "@/app/api/v1/profile/route";
import { assertConformsToSpec } from "./conformance";
import { apiRequest } from "./request";

describe("GET /api/v1/profile", () => {
  it("renvoie le Profil en JSON par défaut", async () => {
    const response = GET(apiRequest("/profile"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(await response.json()).toMatchObject({
      name: "Alexandra Masvidal",
      title: "Développeuse frontend",
      location: "Perpignan",
      tagline: "Je fais le lien entre besoins métier et solutions techniques.",
    });
  });

  it("respecte la spec OpenAPI en JSON", async () => {
    const response = GET(
      apiRequest("/profile", { Accept: "application/json" }),
    );

    assertConformsToSpec(
      "/profile",
      200,
      "application/json",
      await response.json(),
    );
  });

  it("renvoie le même Profil en YAML quand on le demande", async () => {
    const json = await GET(apiRequest("/profile")).json();

    const response = GET(
      apiRequest("/profile", { Accept: "application/yaml" }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "application/yaml; charset=utf-8",
    );
    const yaml = parse(await response.text());
    expect(yaml).toEqual(json);
    assertConformsToSpec("/profile", 200, "application/yaml", yaml);
  });

  it("accepte le paramètre lang, avec repli sur le français", async () => {
    const response = GET(apiRequest("/profile?lang=en"));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      title: "Développeuse frontend",
    });
  });

  it("répond 400 pour une langue non proposée", async () => {
    const response = GET(apiRequest("/profile?lang=de"));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      errors: [{ parameter: "lang", received: "de", allowed: ["fr", "en"] }],
    });
  });

  it("indique aux caches que la réponse dépend de Accept", () => {
    const response = GET(apiRequest("/profile"));

    expect(response.headers.get("Vary")).toBe("Accept");
  });
});
