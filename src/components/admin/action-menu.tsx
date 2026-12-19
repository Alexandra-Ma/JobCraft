"use client";

import { MoreHorizontal } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

/** An action of the menu: what it says, what it does. */
export type MenuAction = {
  label: string;
  /** It deletes: said in the color of an error. */
  danger?: boolean;
  run: () => void;
};

/**
 * The rare actions of a page, behind « ⋯ »: the menu opens on a click or from the
 * keyboard (the arrows move in it), closes on Échap or a click outside, and gives the
 * focus back to its button.
 */
export function ActionMenu({
  label,
  actions,
}: {
  /** The name of the button: « Autres actions ». */
  label: string;
  actions: MenuAction[];
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  const items = () =>
    Array.from(
      root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ??
        [],
    );

  useEffect(() => {
    if (!open) return;
    root.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
      ?.focus();
    const close = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const leave = () => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((shown) => !shown)}
        className="inline-flex size-11 items-center justify-center rounded-full bg-surface text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
      >
        <MoreHorizontal aria-hidden="true" size={18} />
      </button>
      {open ? (
        <div
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              leave();
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const all = items();
              const at = all.findIndex((item) => item.matches(":focus"));
              const step = event.key === "ArrowDown" ? 1 : -1;
              all[(at + step + all.length) % all.length]?.focus();
            } else if (event.key === "Tab") setOpen(false);
          }}
          className="absolute top-full right-0 z-20 mt-2 min-w-60 rounded-xl bg-surface p-1.5 shadow-[0_0_0_1px_var(--line),0_12px_32px_rgba(11,27,51,0.16)]"
        >
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              onClick={() => {
                // The focus first: what the action opens gives it back to the button.
                leave();
                action.run();
              }}
              className={`flex min-h-11 w-full items-center rounded-lg px-3 text-left font-medium hover:bg-neutral ${action.danger ? "text-error" : "text-ink"}`}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
