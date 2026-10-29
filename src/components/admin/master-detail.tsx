"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

/** Whether an element of the collection is open next to its list. */
const useEntryOpen = () => useSelectedLayoutSegment() !== null;

/**
 * A collection and the element being edited: side by side on large screens; on small
 * ones, the list, then the element alone.
 */
export function MasterDetail({
  list,
  children,
}: {
  list: ReactNode;
  children: ReactNode;
}) {
  const open = useEntryOpen();
  return (
    <main className="lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div
        className={`lg:sticky lg:top-8 lg:block lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:p-1 ${open ? "hidden" : ""}`}
      >
        {list}
      </div>
      <div className={`min-w-0 lg:block ${open ? "" : "hidden"}`}>
        {children}
      </div>
    </main>
  );
}

/** The list title: the page's main heading until an element is open. */
export function ListHeading({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const Heading = useEntryOpen() ? "h2" : "h1";
  return (
    <Heading id={id} className="text-2xl font-bold">
      {children}
    </Heading>
  );
}
