import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { pagePadding } from "@/components/admin/frame";

/**
 * The head of an element's page: the link back to its table (and, on its line, a way
 * to the elements next to it, if given), then its title.
 */
export function EntryHeader({
  title,
  listPath,
  listTitle,
  nav,
}: {
  title: string;
  listPath: string;
  listTitle: string;
  nav?: ReactNode;
}) {
  const back = (
    <Link
      href={listPath}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted no-underline hover:text-ink"
    >
      <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.8} />
      {listTitle}
    </Link>
  );
  return (
    <>
      {nav ? (
        <div className="flex items-center justify-between gap-2">
          {back}
          {nav}
        </div>
      ) : (
        back
      )}
      <h1 className="text-3xl font-bold">{title}</h1>
    </>
  );
}

/**
 * The frame of an element's page, full page next to its table (2026-11-04): the link
 * back to the table, the title, then the page, at a reading width.
 */
export function EntryPage({
  title,
  listPath,
  listTitle,
  subtitle,
  nav,
  wide = false,
  children,
}: {
  title: string;
  listPath: string;
  /** The link back: « ← Formation ». */
  listTitle: string;
  /** A line held under the title: « Copie de … ». */
  subtitle?: ReactNode;
  /** On the line of the link back: « Précédente », « Suivante ». */
  nav?: ReactNode;
  /** The whole width, for a page that works side by side (the review of a CV). */
  wide?: boolean;
  children: ReactNode;
}) {
  const header = (
    <EntryHeader
      title={title}
      listPath={listPath}
      listTitle={listTitle}
      nav={nav}
    />
  );
  return (
    <main className={`space-y-8 ${pagePadding} ${wide ? "" : "max-w-4xl"}`}>
      {subtitle ? (
        <div>
          {header}
          {subtitle}
        </div>
      ) : (
        header
      )}
      {children}
    </main>
  );
}
