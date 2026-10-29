"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** An element of a list, as a card link marked as current while it is open. */
export function EntryLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="block min-w-0 flex-1 rounded-lg px-2.5 py-2 text-ink no-underline hover:bg-page aria-[current=page]:bg-accent-soft aria-[current=page]:shadow-[inset_3px_0_0_var(--accent)]"
    >
      {children}
    </Link>
  );
}
