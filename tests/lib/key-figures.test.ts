import { describe, expect, it } from "vitest";
import type { Experience } from "@/api/resources/experiences";
import type { Project } from "@/api/resources/projects";
import { currentExperience, projectCounts, techYears } from "@/lib/key-figures";

const experience = (
  id: string,
  domain: Experience["domain"],
  start: string,
  end: string | null,
) => ({ id, domain, period: { start, end } }) as unknown as Experience;

const project = (status: Project["status"]) =>
  ({ status }) as unknown as Project;

describe("techYears", () => {
  const experiences = [
    experience("elloha", "tech", "2025-03", null),
    experience("kw", "tech", "2023-02", "2025-02"),
    experience("agence", "real-estate", "2017-06", "2021-07"),
  ];

  it("compte les années pleines depuis la première Expérience tech", () => {
    expect(techYears(experiences, "2026-10")).toBe(3);
    expect(techYears(experiences, "2026-01")).toBe(2);
  });

  it("ne compte que le domaine tech", () => {
    expect(techYears([experiences[2] as Experience], "2026-10")).toBeNull();
  });

  it("ne renvoie rien avant une année pleine", () => {
    expect(
      techYears([experience("x", "tech", "2026-03", null)], "2026-10"),
    ).toBeNull();
  });
});

describe("projectCounts", () => {
  it("compte les Projets et ceux en ligne", () => {
    expect(
      projectCounts([project("live"), project("in-progress"), project("live")]),
    ).toEqual({ total: 3, live: 2 });
  });
});

describe("currentExperience", () => {
  it("renvoie l'Expérience sans date de fin la plus récente", () => {
    expect(
      currentExperience([
        experience("ancienne", "tech", "2020-01", "2022-01"),
        experience("side", "tech", "2024-01", null),
        experience("actuelle", "tech", "2025-03", null),
      ])?.id,
    ).toBe("actuelle");
  });

  it("ne renvoie rien sans poste en cours", () => {
    expect(
      currentExperience([experience("x", "tech", "2020-01", "2021-01")]),
    ).toBeUndefined();
  });
});
