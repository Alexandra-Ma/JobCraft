import Link from "next/link";
import { listTagParam } from "@/admin/sections";
import { type Tone, toneClasses } from "@/admin/status-tones";

/** The address parameter of the text searched in a table. */
export const queryParam = "q";

/** Lower case, without accents: « expérience » matches « Experience ». */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** What shows before a tag is chosen, when not everything does. */
export type DefaultView = { label: string; hiddenTags: string[] };

/**
 * The rows a table shows: those with the tag chosen (or, without one, those the default
 * view keeps), whose text holds every word searched.
 */
export function filterRows<Row>(
  rows: readonly Row[],
  {
    tag,
    query,
    tagsOf,
    textOf,
    defaultView,
  }: {
    tag?: string;
    query?: string;
    tagsOf: (row: Row) => string[];
    textOf: (row: Row) => string;
    defaultView?: DefaultView;
  },
): Row[] {
  const words = fold(query ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return rows.filter((row) => {
    const tags = tagsOf(row);
    const kept = tag
      ? tags.includes(tag)
      : !tags.some((name) => defaultView?.hiddenTags.includes(name));
    return kept && words.every((word) => fold(textOf(row)).includes(word));
  });
}

/** The tags of the rows, each with how many rows carry it, in order of appearance. */
export function tagCounts<Row>(
  rows: readonly Row[],
  tagsOf: (row: Row) => string[],
): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    for (const name of tagsOf(row))
      counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => ({ name, count }));
}

const chipClass =
  "inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold no-underline hover:opacity-80 aria-[current=true]:shadow-[0_0_0_2px_var(--accent)]";

/**
 * The filters above a table: a search (sent with Entrée or « Filtrer ») and one tag at a time, both in
 * the address, the other parameters (sort, period) kept.
 */
export function TableFilters({
  label,
  path,
  params,
  tags,
  shownByDefault,
  defaultView,
  toneOf,
}: {
  label: string;
  path: string;
  params: Record<string, string | string[] | undefined>;
  tags: { name: string; count: number }[];
  /** How many rows show without a tag chosen. */
  shownByDefault: number;
  defaultView?: DefaultView;
  /** The color of a tag that tells a status (design A); neutral otherwise. */
  toneOf?: (tag: string) => Tone | undefined;
}) {
  const kept = Object.entries(params).flatMap(
    ([name, value]): [string, string][] =>
      typeof value === "string" ? [[name, value]] : [],
  );
  const chosen = params[listTagParam];
  const hrefWith = (tag?: string) => {
    const next = new URLSearchParams(
      kept.filter(([name]) => name !== listTagParam),
    );
    if (tag) next.set(listTagParam, tag);
    return next.size > 0 ? `${path}?${next}` : path;
  };
  const query = params[queryParam];
  return (
    <div className="space-y-2">
      <search>
        <form
          method="get"
          action={path}
          aria-label={label}
          className="flex gap-2"
        >
          {kept
            .filter(([name]) => name !== queryParam)
            .map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
          <input
            type="search"
            name={queryParam}
            defaultValue={typeof query === "string" ? query : ""}
            placeholder="Rechercher…"
            aria-label={label}
            className="min-h-11 w-full min-w-0 rounded-lg bg-surface px-3 shadow-[0_0_0_1px_var(--line)] focus:shadow-[0_0_0_1px_var(--accent)]"
          />
          <button
            type="submit"
            className="min-h-11 shrink-0 rounded-full bg-surface px-4 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
          >
            Filtrer
          </button>
        </form>
      </search>
      <nav aria-label="Filtrer par badge">
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          <li>
            <Link
              href={hrefWith()}
              aria-current={chosen === undefined ? "true" : undefined}
              className={`${chipClass} ${toneClasses.accent}`}
            >
              {defaultView?.label ?? "Tout"} · {shownByDefault}
            </Link>
          </li>
          {tags.map(({ name, count }) => (
            <li key={name}>
              <Link
                href={hrefWith(name)}
                aria-current={chosen === name ? "true" : undefined}
                className={`${chipClass} ${toneClasses[toneOf?.(name) ?? "neutral"]}`}
              >
                {name} · {count}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
