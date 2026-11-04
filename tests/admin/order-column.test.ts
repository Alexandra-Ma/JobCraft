import { describe, expect, it } from "vitest";
import type { Column } from "@/components/admin/data-table";
import { inSiteOrder } from "@/components/admin/order-column";

type Row = { id: string; rank: number; title: string };

const columns: Column<Row>[] = [
  {
    col: "title",
    label: "Titre",
    cell: (row) => row.title,
    sortValue: (row) => row.title,
  },
];

const row: Row = { id: "a", rank: 0, title: "A" };

/** Whether the column « Ordre » shows its arrows, rather than the rank. */
const arrows = (table: { columns: Column<Row>[] }) =>
  typeof table.columns[0]?.cell(row) !== "number";

describe("la colonne « Ordre »", () => {
  it("trie dans l'ordre du site par défaut, avec les flèches", () => {
    const table = inSiteOrder("projects", columns, {
      params: {},
      all: 3,
      shown: 3,
    });
    expect(table.sort).toEqual({ col: "order", order: "asc" });
    expect(table.columns.map((column) => column.col)).toEqual([
      "order",
      "title",
    ]);
    expect(arrows(table)).toBe(true);
  });

  it("n'a plus que le rang, triée autrement", () => {
    const table = inSiteOrder("projects", columns, {
      params: { sort: "title", order: "asc" },
      all: 3,
      shown: 3,
    });
    expect(table.sort).toEqual({ col: "title", order: "asc" });
    expect(arrows(table)).toBe(false);
    expect(table.columns[0]?.cell(row)).toBe(1);
  });

  it("n'a plus que le rang, à l'envers ou filtrée", () => {
    expect(
      arrows(
        inSiteOrder("projects", columns, {
          params: { sort: "order", order: "desc" },
          all: 3,
          shown: 3,
        }),
      ),
    ).toBe(false);
    expect(
      arrows(
        inSiteOrder("projects", columns, { params: {}, all: 3, shown: 2 }),
      ),
    ).toBe(false);
  });
});
