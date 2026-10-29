"use client";

import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";

/** The buttons of a modal. */
export const modalButtonClass =
  "min-h-11 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral";
export const modalPrimaryClass =
  "min-h-11 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";
export const modalDangerClass =
  "min-h-11 rounded-full bg-surface px-5 font-medium text-error shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

/**
 * A modal dialog of the Backoffice: a title, a text, then its actions. The safe one
 * carries `data-autofocus` and gets the focus on each opening; Échap closes the dialog.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      element.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && element.open) element.close();
  }, [open]);

  // A page left behind stays in the document, hidden (React Activity): a modal left open
  // there would keep the visible page inert.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-surface p-6 text-sm text-body shadow-[0_0_0_1px_var(--line),0_16px_48px_rgba(11,27,51,0.24)] backdrop:bg-[rgba(11,27,51,0.55)]"
    >
      <h2 id={`${id}-title`} className="text-lg font-semibold text-ink">
        {title}
      </h2>
      <div id={`${id}-text`} className="mt-2 space-y-2 text-muted">
        {children}
      </div>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {actions}
      </div>
    </dialog>
  );
}
