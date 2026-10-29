import type { Corpus } from "@/corpus/schema";
import { statusLabels } from "./labels";
import { corpusSections } from "./sections";

/** What the ⌘K palette offers, by group. */
export type PaletteGroup = "corpus" | "sections" | "actions";

export type PaletteItem = {
  group: PaletteGroup;
  label: string;
  /** What it is, shown after the label: « Expérience · elloha · 2025-03 ». */
  detail: string;
  href: string;
  /** Other words it is found by (English label, synonyms…). */
  keywords: string[];
};

const privately = (visibility: string, detail: string) =>
  visibility === "prive" ? `${detail} · privé` : detail;

/**
 * Everything the palette can reach: the sections, every element of the Corpus by its
 * title or name (private ones included: the Backoffice is Alexandra's alone) and the
 * creation of a new element.
 */
export function paletteItems(corpus: Corpus): PaletteItem[] {
  const categoryLabel = new Map(
    corpus.skillCategories.map((category) => [category.id, category.label.fr]),
  );
  const sections: PaletteItem[] = [
    { label: "Accueil", href: "/admin" },
    ...corpusSections(corpus),
  ].map(({ label, href }) => ({
    group: "sections",
    label,
    detail: "Section",
    href,
    keywords: [],
  }));

  const entries: PaletteItem[] = [
    ...corpus.experiences.map((experience) => ({
      label: experience.title.fr,
      detail: privately(
        experience.visibility,
        `Expérience · ${experience.employer.name} · ${experience.period.start}`,
      ),
      href: `/admin/experiences/${experience.id}`,
      keywords: [
        experience.employer.name,
        experience.title.en ?? "",
        ...(experience.titleVariants ?? []).map((variant) => variant.fr),
      ],
    })),
    ...corpus.skills.map((skill) => ({
      label: skill.label.fr,
      detail: privately(
        skill.visibility,
        `Compétence · ${categoryLabel.get(skill.category) ?? skill.category}`,
      ),
      href: `/admin/competences/${skill.id}`,
      keywords: [skill.label.en ?? "", ...(skill.aliases ?? [])],
    })),
    ...corpus.education.map((entry) => ({
      label: entry.title.fr,
      detail: privately(
        entry.visibility,
        `Formation · ${entry.school.name} · ${entry.year}`,
      ),
      href: `/admin/formation/${entry.id}`,
      keywords: [entry.school.name, entry.title.en ?? ""],
    })),
    ...corpus.projects.map((project) => ({
      label: project.title.fr,
      detail: privately(
        project.visibility,
        `Projet · ${statusLabels[project.status]}`,
      ),
      href: `/admin/projets/${project.id}`,
      keywords: [project.title.en ?? ""],
    })),
  ].map((entry) => ({
    ...entry,
    group: "corpus",
    keywords: entry.keywords.filter(Boolean),
  }));

  const actions: PaletteItem[] = [
    { label: "Nouvelle Expérience", href: "/admin/experiences/nouvelle" },
    { label: "Nouvelle Compétence", href: "/admin/competences/nouvelle" },
    { label: "Nouvelle Formation", href: "/admin/formation/nouvelle" },
    { label: "Nouveau Projet", href: "/admin/projets/nouveau" },
  ].map(({ label, href }) => ({
    group: "actions",
    label,
    detail: "Créer",
    href,
    keywords: ["ajouter", "créer"],
  }));

  return [...entries, ...sections, ...actions];
}

/** Lower case, without accents: « experience » finds « Expérience ». */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const groupOrder: readonly PaletteGroup[] = ["corpus", "sections", "actions"];

/**
 * The items matching what was typed, Corpus first: every word must appear in the label,
 * the detail or the keywords; those whose label starts with the first word come first in
 * their group. Nothing typed: the sections and the actions.
 */
export function searchPalette(
  items: readonly PaletteItem[],
  query: string,
): PaletteItem[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const first = words[0];
  if (first === undefined) {
    return items.filter((item) => item.group !== "corpus");
  }
  const found = items.filter((item) => {
    const text = fold([item.label, item.detail, ...item.keywords].join(" "));
    return words.every((word) => text.includes(word));
  });
  const starts = (item: PaletteItem) => fold(item.label).startsWith(first);
  return groupOrder.flatMap((group) => {
    const inGroup = found.filter((item) => item.group === group);
    return [
      ...inGroup.filter(starts),
      ...inGroup.filter((item) => !starts(item)),
    ];
  });
}
