import Link from "next/link";
import { originParam } from "@/admin/sections";
import { toneClasses } from "@/admin/status-tones";

/** An origin offered: its value in the address (none: every origin), its label, its count. */
export type OriginChoice = { value?: string; label: string; count: number };

const chipClass =
  "inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold no-underline hover:opacity-80 aria-[current=true]:shadow-[0_0_0_2px_var(--accent)]";

/**
 * Where the Annonces come from, one origin at a time, in the address; the other
 * parameters (badge, search, sort, period) kept.
 */
export function OriginFilter({
  path,
  params,
  choices,
}: {
  path: string;
  params: Record<string, string | string[] | undefined>;
  choices: OriginChoice[];
}) {
  const kept = Object.entries(params).flatMap(
    ([name, value]): [string, string][] =>
      typeof value === "string" && name !== originParam ? [[name, value]] : [],
  );
  const chosen = params[originParam];
  const hrefWith = (value?: string) => {
    const next = new URLSearchParams(kept);
    if (value) next.set(originParam, value);
    return next.size > 0 ? `${path}?${next}` : path;
  };
  return (
    <nav aria-label="Filtrer par origine">
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {choices.map(({ value, label, count }) => (
          <li key={value ?? ""}>
            <Link
              href={hrefWith(value)}
              aria-current={chosen === value ? "true" : undefined}
              className={`${chipClass} ${toneClasses[value === undefined ? "accent" : "neutral"]}`}
            >
              {label} · {count}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
