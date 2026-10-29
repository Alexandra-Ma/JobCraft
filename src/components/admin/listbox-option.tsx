"use client";

import type { ReactNode } from "react";

/**
 * A suggestion of a combobox (the Skill search, the ⌘K palette): chosen with the mouse
 * here, with the keyboard from the search field.
 */
export function Option({
  id,
  active,
  onChoose,
  onHover,
  className = "",
  children,
}: {
  id: string;
  active: boolean;
  onChoose: () => void;
  onHover: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    // The keyboard stays in the search field (aria-activedescendant): the options are
    // neither focusable nor keyboard targets themselves.
    // biome-ignore lint/a11y/useFocusableInteractive: combobox pattern, see above.
    // biome-ignore lint/a11y/useKeyWithClickEvents: combobox pattern, see above.
    <div
      id={id}
      role="option"
      aria-selected={active}
      // Keeps the focus in the search field.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      onMouseEnter={onHover}
      // Scrolled into sight below a sticky group heading.
      className={`flex min-h-11 scroll-mt-8 cursor-pointer items-center px-3 py-2 text-ink aria-selected:bg-accent-soft ${className}`}
    >
      {children}
    </div>
  );
}
