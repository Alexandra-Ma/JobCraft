"use client";

import {
  type ReactNode,
  useActionState,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type FieldErrors,
  type FormState,
  initialFormState,
} from "@/admin/form";
import { LanguageToggle, useLanguageView } from "./language-view";
import { fieldsInError, useSubmissionToast } from "./toaster";
import {
  corpusFormAttribute,
  unsavedProps,
  useUnsavedChanges,
} from "./unsaved-changes";

export type EntryAction = (
  previous: FormState,
  formData: FormData,
) => Promise<FormState>;

/**
 * Le formulaire d'un élément du Corpus. Les champs sont remontés à chaque envoi avec la
 * saisie envoyée (ou enregistrée) : rien n'est perdu en cas d'erreur. Tant qu'une
 * modification n'est pas enregistrée, la barre d'enregistrement reste visible.
 */
export function EntryForm({
  action,
  initial,
  label,
  fields,
  languages = true,
  savedMessage = "Enregistré : le site public est à jour.",
}: {
  action: EntryAction;
  initial: unknown;
  label: string;
  fields: (values: unknown, errors?: FieldErrors) => ReactNode;
  /** The FR / EN / FR + EN switch, for forms with bilingual fields. */
  languages?: boolean;
  /** Said once a save went through. */
  savedMessage?: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const form = useRef<HTMLFormElement>(null);

  // The last saved values: what « Annuler les modifications » brings back.
  const [saved, setSaved] = useState({ submission: 0, values: initial });
  if (state.saved && state.submission !== saved.submission) {
    setSaved({ submission: state.submission, values: state.values });
  }
  // A reset shows the saved values, without the errors of the discarded input.
  const [reset, setReset] = useState({ count: 0, submission: -1 });
  const showSaved = reset.submission === state.submission;
  const values = showSaved ? saved.values : (state.values ?? initial);
  const errors = showSaved ? undefined : state.errors;
  const viewKey = `${state.submission}-${reset.count}`;

  // Next keeps a page left behind mounted but hidden (React Activity). Leaving with
  // unsaved changes means giving them up: the form comes back with its saved values.
  const submission = useRef(state.submission);
  submission.current = state.submission;
  useLayoutEffect(
    () => () =>
      setReset((current) => ({
        count: current.count + 1,
        submission: submission.current,
      })),
    [],
  );

  const changes = useUnsavedChanges(form, saved.submission, viewKey);
  useSubmissionToast(
    state.submission,
    state.errors
      ? { kind: "error", message: state.errors[""] ?? fieldsInError }
      : state.saved
        ? { kind: "success", message: savedMessage }
        : undefined,
  );
  const languageView = useLanguageView();

  return (
    <form
      ref={form}
      action={formAction}
      // Les erreurs viennent du serveur, en français, à côté du champ fautif.
      noValidate
      aria-label={label}
      {...{ [corpusFormAttribute]: "" }}
      {...unsavedProps(changes)}
      // The bilingual fields show French, English or both (`LocalizedField`); the
      // hidden ones are still sent.
      data-language-view={languageView}
      className="group/language space-y-6"
    >
      {languages ? (
        <div className="flex justify-end">
          <LanguageToggle />
        </div>
      ) : null}
      <div key={viewKey} className="space-y-6">
        {fields(values, errors)}
      </div>
      <FormFooter
        pending={pending}
        changes={changes}
        onReset={() =>
          setReset({ count: reset.count + 1, submission: state.submission })
        }
      />
    </form>
  );
}

const noSubscription = () => () => {};

/** ⌘S on Apple devices, Ctrl+S elsewhere (and before hydration). */
function useSaveShortcut() {
  return useSyncExternalStore(
    noSubscription,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘S" : "Ctrl+S"),
    () => "Ctrl+S",
  );
}

/**
 * Le bouton d'enregistrement ; le résultat d'un envoi passe par un toast. Avec des
 * modifications non enregistrées, il devient une barre collante en bas de l'écran
 * (au-dessus de la barre d'onglets sur mobile), avec leur nombre.
 */
function FormFooter({
  pending,
  changes,
  onReset,
}: {
  pending: boolean;
  changes: number;
  onReset: () => void;
}) {
  const shortcut = useSaveShortcut();
  return (
    <div
      className={
        changes > 0
          ? "sticky bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-[5] -mx-3 space-y-2 rounded-xl bg-surface px-3 py-2 shadow-[0_0_0_1px_var(--line),0_4px_16px_rgba(11,27,51,0.12)] md:bottom-4"
          : "space-y-2"
      }
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {changes > 0 ? (
          <p className="m-0 font-semibold text-ink">
            {changes === 1
              ? "1 modification non enregistrée"
              : `${changes} modifications non enregistrées`}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {changes > 0 ? (
            <button
              type="button"
              onClick={onReset}
              className="min-h-11 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
            >
              Annuler les modifications
            </button>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            aria-keyshortcuts="Meta+S Control+S"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            {pending ? "Enregistrement…" : "Enregistrer"}
            <span
              aria-hidden="true"
              className="hidden rounded border border-white/50 px-1.5 font-mono text-xs font-medium sm:inline"
            >
              {shortcut}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
