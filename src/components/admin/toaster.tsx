"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { doneParams } from "@/admin/usages";

/** What a toast offers to do about what it tells: « Annuler » a change, for instance. */
export type ToastAction = { label: string; run: () => void };

type Toast = {
  id: number;
  kind: "success" | "error";
  message: string;
  action?: ToastAction;
};

let toasts: Toast[] = [];
let nextId = 0;
const listeners = new Set<(list: Toast[]) => void>();

function publish(list: Toast[]) {
  toasts = list;
  for (const listener of listeners) listener(list);
}

/** How long a toast stays: an error, longer, to be read. */
const duration = { success: 5000, error: 10000 } as const;

/**
 * Tells Alexandra how an action ended, on any page of the Backoffice, even after the
 * page changed (a deletion goes back to the list). With an `action`, the toast offers
 * it for `lasts` milliseconds (the time a change can be undone), then goes.
 */
export function showToast(
  kind: Toast["kind"],
  message: string,
  { action, lasts }: { action?: ToastAction; lasts?: number } = {},
) {
  const toast = { id: nextId++, kind, message, ...(action ? { action } : {}) };
  publish([...toasts, toast]);
  window.setTimeout(() => dismiss(toast.id), lasts ?? duration[kind]);
}

/** What a form says once a submission ended: a success, or an error. */
export type Outcome = { kind: Toast["kind"]; message: string };

/**
 * Tells by a toast, once, how a form's submission ended: the pattern of the whole
 * Backoffice (a field's own error stays beside the field). `submission` changes at
 * each submission; a page shown again (React Activity) does not tell it twice.
 */
export function useSubmissionToast(
  submission: unknown,
  outcome: Outcome | undefined,
) {
  const told = useRef(submission);
  useEffect(() => {
    if (told.current === submission) return;
    told.current = submission;
    if (outcome) showToast(outcome.kind, outcome.message);
  });
}

/** Said when a refused submission has errors beside its fields. */
export const fieldsInError =
  "Le formulaire contient des erreurs\u00a0: voir les champs signalés.";

function dismiss(id: number) {
  publish(toasts.filter((toast) => toast.id !== id));
}

/**
 * The toasts, at the bottom of the screen (above the tab bar on phones), announced to
 * screen readers: politely for a success, at once for an error.
 */
export function Toaster() {
  const [list, setList] = useState(toasts);
  const params = useSearchParams();
  const created = params.get(doneParams.created);
  const deleted = params.get(doneParams.deleted);
  const frozen = params.get(doneParams.frozen);
  const known = params.get(doneParams.known);
  const pathname = usePathname();
  const router = useRouter();

  // Back on a list after a creation or a deletion, on a CV once frozen: told once, then out of the address.
  // Non-breaking spaces, as French typography wants: « » and « : » stay with their words.
  // The effect can run again before the address is cleaned (a new `router`, the
  // same address): the same announcement is told only once.
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (
      created === null &&
      deleted === null &&
      frozen === null &&
      known === null
    ) {
      announced.current = null;
      return;
    }
    const announcement = `${pathname}|${created}|${deleted}|${frozen}|${known}`;
    if (announced.current === announcement) return;
    announced.current = announcement;
    if (created !== null) {
      showToast(
        "success",
        `Création effectuée\u00a0: «\u00a0${created}\u00a0».`,
      );
    }
    if (deleted !== null) {
      showToast(
        "success",
        `Suppression effectuée\u00a0: «\u00a0${deleted}\u00a0».`,
      );
    }
    if (frozen !== null) {
      showToast("success", "CV figé\u00a0: ses fichiers sont enregistrés.");
    }
    if (known !== null) {
      showToast(
        "success",
        "Cette Annonce est déjà enregistrée, avec le même lien\u00a0: la voici.",
      );
    }
    router.replace(pathname);
  }, [created, deleted, frozen, known, pathname, router]);

  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  const shown = (kind: Toast["kind"]) =>
    list
      .filter((toast) => toast.kind === kind)
      .map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-3 rounded-xl bg-surface py-3 pr-2 pl-4 text-sm text-ink shadow-[0_0_0_1px_var(--line),0_8px_24px_rgba(11,27,51,0.16)]"
        >
          {toast.kind === "success" ? (
            <CircleCheck
              aria-hidden="true"
              size={18}
              className="shrink-0 text-success"
            />
          ) : (
            <CircleAlert
              aria-hidden="true"
              size={18}
              className="shrink-0 text-error"
            />
          )}
          <p className="flex-1">{toast.message}</p>
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                dismiss(toast.id);
                toast.action?.run();
              }}
              className="min-h-9 shrink-0 rounded-full px-3 font-semibold text-accent hover:bg-accent-soft"
            >
              {toast.action.label}
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Fermer le message"
            onClick={() => dismiss(toast.id)}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-neutral hover:text-ink"
          >
            <X aria-hidden="true" size={16} />
          </button>
        </div>
      ));

  return (
    // Above the save bar while it shows (a form with unsaved changes), not over it:
    // on three lines on a phone, on one from 640 px.
    <div className="pointer-events-none fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-stretch gap-2 sm:left-auto sm:w-96 md:right-6 md:bottom-6 [body:has(form[data-unsaved-changes])_&]:bottom-[calc(13rem+env(safe-area-inset-bottom))] sm:[body:has(form[data-unsaved-changes])_&]:bottom-[calc(9rem+env(safe-area-inset-bottom))] md:[body:has(form[data-unsaved-changes])_&]:bottom-24">
      {/* Always in the page, so that a message added later is announced. */}
      <output className="flex flex-col gap-2">{shown("success")}</output>
      <div role="alert" className="flex flex-col gap-2">
        {shown("error")}
      </div>
    </div>
  );
}
