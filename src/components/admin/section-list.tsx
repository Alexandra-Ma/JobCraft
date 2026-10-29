import Link from "next/link";
import type { Section } from "@/admin/sections";

/** The Corpus sections as a list of links, with their number of elements. */
export function SectionList({
  sections,
  labelledBy,
  flush = false,
}: {
  sections: Section[];
  labelledBy?: string;
  /** Inside a card, which draws the frame. */
  flush?: boolean;
}) {
  return (
    <ul
      aria-labelledby={labelledBy}
      className={`m-0 list-none divide-y divide-line-soft p-0 ${flush ? "" : "rounded-xl bg-surface shadow-[0_0_0_1px_var(--line)]"}`}
    >
      {sections.map(({ href, label, count }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 font-medium text-accent no-underline hover:bg-accent-soft"
          >
            {label}
            {count === undefined ? null : (
              <span className="text-xs tabular-nums text-muted">{count}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
