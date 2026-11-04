import { describe, expect, it } from "vitest";
import {
  type Column,
  hrefWith,
  type Sort,
  sortHrefOf,
  sortOf,
  sortRows,
} from "@/components/admin/data-table";
import { filterRows, tagCounts } from "@/components/admin/table-filters";

type Row = {
  id: number;
  name: string;
  at?: string;
  days?: number;
  tags: string[];
};

const columns: Column<Row>[] = [
  {
    col: "name",
    label: "Nom",
    cell: (row) => row.name,
    sortValue: (row) => row.name,
  },
  {
    col: "at",
    label: "Date",
    cell: (row) => row.at,
    sortValue: (row) => row.at,
  },
  {
    col: "days",
    label: "Jours",
    cell: (row) => row.days,
    sortValue: (row) => row.days,
  },
  { col: "plain", label: "Sans tri", cell: (row) => row.id },
];

const rows: Row[] = [
  {
    id: 1,
    name: "Éva",
    at: "2026-10-02",
    days: 10,
    tags: ["envoyée", "Annonce"],
  },
  { id: 2, name: "alice", at: "2026-10-20", tags: ["à envoyer", "Annonce"] },
  { id: 3, name: "Bruno", days: 2, tags: ["envoyée", "Transmission"] },
];

const ids = (list: Row[]) => list.map((row) => row.id);

describe("le tri d'une table", () => {
  it("lit le tri de l'adresse, s'il vise une colonne triable", () => {
    const fallback: Sort = { col: "at", order: "desc" };
    expect(sortOf({ sort: "name", order: "asc" }, columns, fallback)).toEqual({
      col: "name",
      order: "asc",
    });
    expect(
      sortOf({ sort: "name", order: "n'importe" }, columns, fallback),
    ).toEqual({
      col: "name",
      order: "desc",
    });
    expect(sortOf({ sort: "plain" }, columns, fallback)).toEqual(fallback);
    expect(sortOf({ sort: ["name"] }, columns, fallback)).toEqual(fallback);
  });

  it("trie les textes à la française, les dates et les nombres, les vides toujours à la fin", () => {
    expect(ids(sortRows(rows, columns, { col: "name", order: "asc" }))).toEqual(
      [2, 3, 1],
    );
    expect(ids(sortRows(rows, columns, { col: "at", order: "desc" }))).toEqual([
      2, 1, 3,
    ]);
    expect(ids(sortRows(rows, columns, { col: "at", order: "asc" }))).toEqual([
      1, 2, 3,
    ]);
    expect(ids(sortRows(rows, columns, { col: "days", order: "asc" }))).toEqual(
      [3, 1, 2],
    );
  });
});

describe("l'adresse d'une table", () => {
  it("garde les autres paramètres et change ceux qu'on lui donne", () => {
    expect(
      hrefWith(
        "/admin/annonces",
        { q: "lyon", period: "week", badge: ["a", "b"] },
        { period: "month" },
      ),
    ).toBe("/admin/annonces?q=lyon&period=month");
  });

  it("trie autrement, filtres compris", () => {
    const hrefOf = sortHrefOf("/admin/cv", { q: "dev", sort: "created" });
    expect(hrefOf({ col: "name", order: "asc" })).toBe(
      "/admin/cv?q=dev&sort=name&order=asc",
    );
  });
});

describe("les filtres d'une table", () => {
  const tagsOf = (row: Row) => row.tags;
  const textOf = (row: Row) => [row.name, ...row.tags].join(" ");

  it("garde les lignes du badge choisi, et celles dont le texte contient chaque mot", () => {
    expect(ids(filterRows(rows, { tag: "envoyée", tagsOf, textOf }))).toEqual([
      1, 3,
    ]);
    expect(
      ids(filterRows(rows, { query: "eva annonce", tagsOf, textOf })),
    ).toEqual([1]);
  });

  it("cache par défaut ce que la vue par défaut écarte, sauf si son badge est choisi", () => {
    const defaultView = { label: "En cours", hiddenTags: ["Transmission"] };
    expect(ids(filterRows(rows, { tagsOf, textOf, defaultView }))).toEqual([
      1, 2,
    ]);
    expect(
      ids(
        filterRows(rows, { tag: "Transmission", tagsOf, textOf, defaultView }),
      ),
    ).toEqual([3]);
  });

  it("compte chaque badge", () => {
    expect(tagCounts(rows, tagsOf)).toEqual([
      { name: "envoyée", count: 2 },
      { name: "Annonce", count: 2 },
      { name: "à envoyer", count: 1 },
      { name: "Transmission", count: 1 },
    ]);
  });
});
