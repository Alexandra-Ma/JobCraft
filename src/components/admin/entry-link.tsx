"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The link to an element of a list, marked as current while it is open. */
export function EntryLink({
  href,
  children,
}: {
  href: string;
  children: string;
}) {
  const current = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="font-medium text-accent aria-[current=page]:font-semibold aria-[current=page]:text-ink"
    >
      {children}
    </Link>
  );
}
