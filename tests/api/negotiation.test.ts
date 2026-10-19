import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/v1/profile/route";
import { assertConformsToSpec } from "./conformance";
import { apiRequest } from "./request";

const contentTypeFor = (accept: string) =>
  GET(apiRequest("/profile", { Accept: accept })).headers.get("Content-Type");

describe("Négociation de contenu", () => {
  it.each([
    ["*/*", "application/json"],
    ["application/*", "application/json"],
    ["text/html, */*;q=0.8", "application/json"],
    ["application/yaml;q=0.5, application/json", "application/json"],
    ["application/yaml, application/json;q=0.1", "application/yaml"],
    ["text/html, application/yaml", "application/yaml"],
  ])("Accept: %s → %s", (accept, expected) => {
    expect(contentTypeFor(accept)).toBe(`${expected}; charset=utf-8`);
  });

  it("répond 406 en problem+json quand aucun format demandé n'est servi", async () => {
    const response = GET(apiRequest("/profile", { Accept: "text/html" }));

    expect(response.status).toBe(406);
    expect(response.headers.get("Content-Type")).toBe(
      "application/problem+json",
    );
    const problem = await response.json();
    expect(problem).toMatchObject({
      type: "https://alexandra.mv-dev.com/problems/not-acceptable",
      status: 406,
      instance: "/api/v1/profile",
    });
    assertConformsToSpec("/profile", 406, "application/problem+json", problem);
  });

  it("ignore un format explicitement refusé (q=0)", () => {
    const response = GET(
      apiRequest("/profile", { Accept: "application/json;q=0" }),
    );

    expect(response.status).toBe(406);
  });
});
