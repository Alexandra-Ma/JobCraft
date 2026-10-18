import { describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/v1/[...unknown]/route";
import { apiRequest } from "./request";

describe("Route inconnue sous /api/v1", () => {
  it("répond 404 en problem+json", async () => {
    const response = GET(apiRequest("/hobbies"));

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toBe(
      "application/problem+json",
    );
    expect(await response.json()).toEqual({
      type: "https://alexandra.mv-dev.com/problems/not-found",
      title: "Ressource introuvable",
      status: 404,
      detail: "Aucune Route ne correspond à /api/v1/hobbies.",
      instance: "/api/v1/hobbies",
    });
  });

  it("répond 404 quelle que soit la méthode", () => {
    expect(POST(apiRequest("/hobbies")).status).toBe(404);
  });
});
