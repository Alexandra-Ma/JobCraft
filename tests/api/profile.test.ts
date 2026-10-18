import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/v1/profile/route";
import { assertConformsToSpec } from "./conformance";

describe("GET /api/v1/profile", () => {
  it("renvoie le Profil en JSON", async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    const body = await response.json();
    expect(body).toMatchObject({
      name: "Alexandra Masvidal",
      title: "Développeuse frontend",
      location: "Perpignan",
    });
  });

  it("respecte la spec OpenAPI", async () => {
    const body = await GET().json();

    assertConformsToSpec("/profile", 200, "application/json", body);
  });
});
