import type { ReactNode } from "react";
import { EntryHeader } from "@/components/admin/collection-list";
import { pagePadding } from "@/components/admin/frame";

/**
 * The frame of an element's page, full page next to its table (2026-11-04): the link
 * back to the table, the title, then the page, at a reading width.
 */
export function EntryPage({
  title,
  listPath,
  listTitle,
  children,
}: {
  title: string;
  listPath: string;
  /** The link back: « ← Formation ». */
  listTitle: string;
  children: ReactNode;
}) {
  return (
    <main className={`max-w-4xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title={title}
        listPath={listPath}
        listTitle={listTitle}
        alwaysBack
      />
      {children}
    </main>
  );
}
