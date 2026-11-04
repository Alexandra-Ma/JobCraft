import { ArrowDown, ArrowUp } from "lucide-react";
import { moveEntry } from "@/admin/collection-actions";
import { type Column, type Sort, sortOf } from "@/components/admin/data-table";

const iconButtonClass =
  "inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-neutral disabled:opacity-40";

/** Moves an element up or down in its order on the site (in its category, for a Skill). */
export function ReorderButtons({
  collection,
  id,
  title,
  first,
  last,
}: {
  collection: "skillCategories" | "skills" | "projects";
  id: string;
  title: string;
  first: boolean;
  last: boolean;
}) {
  return (
    <>
      <form action={moveEntry.bind(null, collection, id, -1)}>
        <button
          type="submit"
          disabled={first}
          aria-label={`Monter « ${title} »`}
          className={iconButtonClass}
        >
          <ArrowUp aria-hidden="true" size={18} />
        </button>
      </form>
      <form action={moveEntry.bind(null, collection, id, 1)}>
        <button
          type="submit"
          disabled={last}
          aria-label={`Descendre « ${title} »`}
          className={iconButtonClass}
        >
          <ArrowDown aria-hidden="true" size={18} />
        </button>
      </form>
    </>
  );
}

/** The key of the column « Ordre » in the address, which sorts in the order of the site. */
export const orderCol = "order";

/**
 * The column « Ordre » of a table whose order is the site's (2026-11-04): its rank, and
 * the arrows that change it when the table shows that whole order (sorted by it, rising,
 * neither filtered nor searched).
 */
export function orderColumn<
  Row extends { id: string; rank: number; title: string },
>(
  collection: "skillCategories" | "projects",
  { count, arrows }: { count: number; arrows: boolean },
): Column<Row> {
  return {
    col: orderCol,
    label: "Ordre",
    sortValue: (row) => row.rank,
    control: arrows,
    cell: (row) =>
      arrows ? (
        <span className="inline-flex items-center md:-my-2">
          <ReorderButtons
            collection={collection}
            id={row.id}
            title={row.title}
            first={row.rank === 0}
            last={row.rank === count - 1}
          />
        </span>
      ) : (
        row.rank + 1
      ),
  };
}

/**
 * The sort of a table in the order of the site by default, and its columns, « Ordre »
 * first: with its arrows when the table shows the whole order, rising.
 */
export function inSiteOrder<
  Row extends { id: string; rank: number; title: string },
>(
  collection: "skillCategories" | "projects",
  columns: readonly Column<Row>[],
  {
    params,
    all,
    shown,
  }: {
    params: Record<string, string | string[] | undefined>;
    all: number;
    shown: number;
  },
): { sort: Sort; columns: Column<Row>[] } {
  const plain = [
    orderColumn<Row>(collection, { count: all, arrows: false }),
    ...columns,
  ];
  const sort = sortOf(params, plain, { col: orderCol, order: "asc" });
  const whole = sort.col === orderCol && sort.order === "asc" && shown === all;
  return {
    sort,
    columns: whole
      ? [orderColumn<Row>(collection, { count: all, arrows: true }), ...columns]
      : plain,
  };
}
