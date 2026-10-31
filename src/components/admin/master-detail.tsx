"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import { pagePadding } from "./frame";
import { SaveBarSlot, saveBarHost } from "./save-bar";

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
    <main className="lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
      <div
        className={`px-4 pt-8 pb-28 sm:px-8 lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-line lg:bg-surface lg:px-2 lg:pt-4 lg:pb-4 ${open ? "hidden" : ""}`}
      >
        {list}
      </div>
      <div
        {...{ [saveBarHost]: "" }}
        className={`min-w-0 flex-col lg:flex lg:min-h-dvh ${pagePadding} ${open ? "flex" : "hidden"}`}
      >
        {/* A reading width, except for a page that works side by side (the review of a CV).
            A page left behind stays here, hidden by `display: none` (React Activity):
            its own width no longer counts. */}
        <div className="max-w-4xl has-[[data-full-width]:not([style*='display:_none']_*)]:max-w-none">
          {children}
        </div>
        <SaveBarSlot />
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
    <Heading id={id} className="text-2xl font-bold lg:text-base">
      {children}
    </Heading>
  );
}
