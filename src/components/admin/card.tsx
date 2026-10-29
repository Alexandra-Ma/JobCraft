import type { ReactNode } from "react";

/** A block of the Backoffice home page: a titled card, as in direction A of the design. */
export function Card({
  id,
  title,
  aside,
  className = "",
  children,
}: {
  id: string;
  title: string;
  /** A short note at the right of the title. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`overflow-hidden rounded-xl bg-surface shadow-[0_0_0_1px_var(--line)] ${className}`}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line-soft px-4 py-3">
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        {aside ? <span className="text-xs text-muted">{aside}</span> : null}
      </header>
      {children}
    </section>
  );
}
