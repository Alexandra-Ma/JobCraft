import { describe, expect, it } from "vitest";
import { paletteItems, searchPalette } from "@/admin/palette-items";
import { corpusStore } from "@/corpus/store";

const items = () => paletteItems(corpusStore().readComplete());

describe("Palette ⌘K", () => {
  it("sans saisie, propose les sections et les actions", () => {
    const found = searchPalette(items(), "  ");

    expect(found.some((item) => item.group === "corpus")).toBe(false);
    expect(found.map((item) => item.label)).toContain("Expériences");
    expect(found.map((item) => item.label)).toContain("Nouvelle Expérience");
  });

  it("mène aux Candidatures par leur Kanban, la Liste à part", () => {
    const sections = items().filter((item) => item.group === "sections");

    expect(sections.find((item) => item.label === "Candidatures")?.href).toBe(
      "/admin/candidatures/kanban",
    );
    expect(
      sections.find((item) => item.label === "Liste des Candidatures")?.href,
    ).toBe("/admin/candidatures");
  });

  it("trouve un élément du Corpus sans accents ni majuscules, avec son lien", () => {
    const found = searchPalette(items(), "REACT");
    const react = found.find((item) => item.label === "React");

    expect(react).toMatchObject({
      group: "corpus",
      href: "/admin/competences/react",
    });
    expect(found[0]?.group).toBe("corpus");
  });

  it("met en tête du groupe les éléments dont le libellé commence par le mot tapé", () => {
    const item = (label: string, keywords: string[] = []) => ({
      group: "corpus" as const,
      label,
      detail: "Compétence",
      href: `/admin/competences/${label}`,
      keywords,
    });
    const found = searchPalette(
      [item("Redux", ["react state"]), item("React"), item("Preact")],
      "react",
    );

    expect(found.map((entry) => entry.label)).toEqual([
      "React",
      "Redux",
      "Preact",
    ]);
  });

  it("exige chaque mot, dans le libellé, le détail ou les mots-clés", () => {
    const corpus = corpusStore().readComplete();
    const experience = corpus.experiences[0];
    if (!experience) throw new Error("Aucune Expérience dans les fixtures");

    const found = searchPalette(
      items(),
      `${experience.employer.name} expérience`,
    );
    expect(found.map((item) => item.href)).toContain(
      `/admin/experiences/${experience.id}`,
    );
    expect(searchPalette(items(), "zzz introuvable")).toEqual([]);
  });

  it("propose les éléments privés, signalés comme tels", () => {
    const corpus = corpusStore().readComplete();
    const hidden = corpus.skills.find((skill) => skill.visibility === "prive");
    if (!hidden) throw new Error("Aucune Compétence privée dans les fixtures");

    const found = searchPalette(items(), hidden.label.fr);
    expect(
      found.find((item) => item.label === hidden.label.fr)?.detail,
    ).toMatch(/privé$/);
  });
});
