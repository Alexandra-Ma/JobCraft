import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { toneClasses } from "@/admin/status-tones";
import { pagePadding } from "@/components/admin/frame";

/** A link next to « Ajouter », at the head of a list: the Kanban of the Candidatures. */
export const listActionClass =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]";

/**
 * The frame of a page of table (2026-11-04): its title and count, « Ajouter », then
 * what the page puts under (statistics, filters, table), no wider than `max-w-6xl`.
 */
export function ListPage({
  title,
  count,
  add,
  actions,
  intro,
  children,
}: {
  title: string;
  count: number;
  /** « Ajouter », and what it adds, for the screen readers: « Ajouter une Annonce ». */
  add: { href: string; label: string };
  /** Links of its own, before « Ajouter ». */
  actions?: ReactNode;
  /** A line under the title. */
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className={`max-w-6xl space-y-6 ${pagePadding}`}>
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">
            {title} <span className="font-medium text-muted">{count}</span>
          </h1>
          <div className="flex flex-wrap gap-2">
            {actions}
            <Link
              href={add.href}
              aria-label={add.label}
              className={listActionClass}
            >
              <Plus aria-hidden="true" size={16} strokeWidth={2} />
              Ajouter
            </Link>
          </div>
        </div>
        {intro ? <p className="m-0 text-muted">{intro}</p> : null}
      </div>
      {children}
    </main>
  );
}

/** The name cell of an element of the Corpus: its link, then its badges (privé, phare…). */
export function EntryName({
  href,
  label,
  badges,
}: {
  href: string;
  label: string;
  badges: readonly string[];
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <Link
        href={href}
        className="font-semibold text-accent underline-offset-2 hover:underline"
      >
        {label}
      </Link>
      {badges.map((badge) => (
        <span
          key={badge}
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${toneClasses.neutral}`}
        >
          {badge}
        </span>
      ))}
    </span>
  );
}
