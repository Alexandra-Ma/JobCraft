import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** The address parameters of the sort: `?sort=<col>&order=asc|desc` (2026-11-01). */
export const sortParam = "sort";
export const orderParam = "order";

export type SortOrder = "asc" | "desc";

export type Sort = { col: string; order: SortOrder };

/** A column of a table: its key in the address, its heading, its cell, how it sorts. */
export type Column<Row> = {
  col: string;
  label: string;
  cell: (row: Row) => ReactNode;
  /** The value it sorts by; without one, the column does not sort. */
  sortValue?: (row: Row) => string | number | undefined;
  /** A long text (a title, a name), going to the next line; the others never do. */
  wrap?: boolean;
  /** Buttons rather than text: in a stacked row, its heading is centred on them. */
  control?: boolean;
};

/** The sort asked for in the address, if a column sorts that way; the default otherwise. */
export function sortOf<Row>(
  params: Record<string, string | string[] | undefined>,
  columns: readonly Column<Row>[],
  fallback: Sort,
): Sort {
  const col = params[sortParam];
  const order = params[orderParam];
  const sortable = columns.some(
    (column) => column.col === col && column.sortValue,
  );
  return typeof col === "string" && sortable
    ? { col, order: order === "asc" ? "asc" : "desc" }
    : fallback;
}

/** The address of the same page with these parameters changed, the others kept. */
export function hrefWith(
  path: string,
  params: Record<string, string | string[] | undefined>,
  changes: Record<string, string>,
): string {
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([name, value]): [string, string][] =>
      typeof value === "string" ? [[name, value]] : [],
    ),
  );
  for (const [name, value] of Object.entries(changes)) query.set(name, value);
  return `${path}?${query}`;
}

/** The address of the same page, sorted another way: the `hrefOf` of a table. */
export function sortHrefOf(
  path: string,
  params: Record<string, string | string[] | undefined>,
): (sort: Sort) => string {
  return (sort) =>
    hrefWith(path, params, { [sortParam]: sort.col, [orderParam]: sort.order });
}

/** The rows in the order asked for; an empty value always last. */
export function sortRows<Row>(
  rows: readonly Row[],
  columns: readonly Column<Row>[],
  sort: Sort,
): Row[] {
  const value = columns.find((column) => column.col === sort.col)?.sortValue;
  if (!value) return [...rows];
  const sign = sort.order === "asc" ? 1 : -1;
  return rows.toSorted((a, b) => {
    const left = value(a);
    const right = value(b);
    if (left === undefined || right === undefined) {
      return left === right ? 0 : left === undefined ? 1 : -1;
    }
    if (typeof left === "number" && typeof right === "number") {
      return (left - right) * sign;
    }
    return String(left).localeCompare(String(right), "fr") * sign;
  });
}

/**
 * A list as a table (2026-11-01): sorted by a click on a heading, the sort in the
 * address. Below `md`, each row is a block instead, each value after its heading (the
 * sort is then the address's, or the default).
 */
export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  hrefOf,
  empty,
}: {
  caption: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  sort: Sort;
  /** The address of the same page, sorted another way. */
  hrefOf: (sort: Sort) => string;
  empty: ReactNode;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line p-6 text-center text-muted">
        {empty}
      </p>
    );
  }
  const cells = (row: Row) =>
    columns.map((column) => ({ column, content: column.cell(row) }));
  return (
    <>
      {/* From `md`: a table. Below: a block a row. Only one shows, so only one is read. */}
      <table className="hidden w-full text-sm md:table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line">
            {columns.map((column) => {
              const current = sort.col === column.col;
              return (
                <th
                  key={column.col}
                  scope="col"
                  aria-sort={
                    current
                      ? sort.order === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className="px-3 py-2 text-left text-xs font-semibold whitespace-nowrap text-muted"
                >
                  {column.sortValue ? (
                    <Link
                      href={hrefOf({
                        col: column.col,
                        order:
                          current && sort.order === "desc" ? "asc" : "desc",
                      })}
                      scroll={false}
                      className="inline-flex min-h-8 items-center gap-1 text-muted no-underline hover:text-accent"
                    >
                      {column.label}
                      {current ? (
                        sort.order === "asc" ? (
                          <ArrowUp aria-hidden="true" size={14} />
                        ) : (
                          <ArrowDown aria-hidden="true" size={14} />
                        )
                      ) : (
                        <ArrowUpDown
                          aria-hidden="true"
                          size={14}
                          className="opacity-50"
                        />
                      )}
                    </Link>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-line-soft last:border-b-0 hover:bg-surface"
            >
              {cells(row).map(({ column, content }) => (
                <td
                  key={column.col}
                  className={`px-3 py-2.5 align-middle ${column.wrap ? "min-w-48 [overflow-wrap:anywhere]" : "whitespace-nowrap"}`}
                >
                  {content}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul
        aria-label={caption}
        className="m-0 list-none space-y-3 p-0 md:hidden"
      >
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className="rounded-xl bg-surface p-3 shadow-[0_0_0_1px_var(--line)]"
          >
            <dl className="m-0 grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5 text-sm">
              {cells(row).map(({ column, content }) => (
                <div key={column.col} className="contents">
                  <dt
                    className={`text-xs text-muted ${column.control ? "self-center" : ""}`}
                  >
                    {column.label}
                  </dt>
                  <dd className="m-0 [overflow-wrap:anywhere]">{content}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
