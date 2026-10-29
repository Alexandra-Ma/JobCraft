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
      {sections
        .flatMap(({ children, ...section }) => [
          { ...section, inset: false },
          // The sub-entries other than the section's own list, set in.
          ...(children ?? [])
            .filter((child) => child.href !== section.href)
            .map((child) => ({ ...child, inset: true })),
        ])
        .map(({ href, label, fullLabel, count, inset }) => (
          <li key={href}>
            <Link
              href={href}
              className={`flex min-h-11 items-center justify-between gap-3 py-3 pr-4 font-medium text-accent no-underline hover:bg-accent-soft ${inset ? "pl-8" : "pl-4"}`}
            >
              {fullLabel ?? label}
              {count === undefined ? null : (
                <span className="text-xs tabular-nums text-muted">{count}</span>
              )}
            </Link>
          </li>
        ))}
    </ul>
  );
}
