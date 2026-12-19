"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  type ChangeState,
  type CvChangeState,
  undoChangeAction,
} from "@/admin/candidature-tracking-actions";
import { valueAt } from "@/admin/form";
import { candidatureStatusTones, toneClasses } from "@/admin/status-tones";
import type { CandidatureStatus } from "@/corpus/candidature-store";
import { type EntryAction, EntryForm } from "./entry-form";
import { SelectField, TextField } from "./fields";
import { showToast } from "./toaster";

type ChangeAction = (
  previous: ChangeState,
  formData: FormData,
) => Promise<ChangeState>;

type Option = { value: string; label: string };

const primary =
  "inline-flex min-h-11 items-center rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";
const secondary =
  "inline-flex min-h-11 items-center rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

/**
 * Tells how a change of status or a Relance ended: done, with « Annuler » for as long
 * as the server allows it (ADR 0006: the only deletion in the Journal); refused, why.
 */
export function tellChange(state: ChangeState, undoMs: number) {
  if (state.error) showToast("error", state.error);
  const done = state.done;
  if (!done) return;
  showToast("success", done.message, {
    lasts: undoMs,
    action: {
      label: "Annuler",
      run: async () => {
        const { ok } = await undoChangeAction(done.eventId);
        showToast(
          ok ? "success" : "error",
          ok
            ? "Changement annulé."
            : "Trop tard pour annuler : changez le statut de nouveau.",
        );
      },
    },
  });
}

/** `tellChange` once for each new answer of a form. */
function useChangeToast(state: ChangeState, undoMs: number) {
  const told = useRef(state.count);
  useEffect(() => {
    if (told.current === state.count) return;
    told.current = state.count;
    tellChange(state, undoMs);
  });
}

/**
 * The status of a Candidature, from its page: another status on a declared date
 * (today by default). Beyond « à envoyer » with a draft CV, the CV is frozen first.
 */
export function StatusForm({
  action,
  current,
  statuses,
  cvDraft,
  noCv,
  today,
  undoMs,
}: {
  action: ChangeAction;
  current: string;
  /** Every status, by its value; the current one is left out. */
  statuses: Option[];
  cvDraft: boolean;
  /** No CV on a Candidature still « à envoyer »: told before it leaves without one. */
  noCv: boolean;
  today: string;
  undoMs: number;
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  useChangeToast(state, undoMs);
  const others = statuses.filter((status) => status.value !== current);
  const [target, setTarget] = useState(others[0]?.value ?? "");
  // The list of statuses changes with the current one: the choice follows.
  if (!others.some((status) => status.value === target) && others[0]) {
    setTarget(others[0].value);
  }
  const freezing = cvDraft && target !== "a-envoyer";
  const leavingBare = noCv && target !== "a-envoyer";

  return (
    <form
      action={formAction}
      aria-label="Changer le statut"
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          name="status"
          label="Nouveau statut"
          defaultValue={target}
          onChange={setTarget}
          options={others}
        />
        <TextField
          name="declaredAt"
          label="Le"
          type="date"
          defaultValue={today}
          hint="Aujourd'hui par défaut : « j'ai relancé hier »."
        />
      </div>
      {freezing ? <input type="hidden" name="freeze" value="1" /> : null}
      {freezing ? (
        <p className="text-sm text-muted">
          Son CV est un brouillon : il sera figé, ses fichiers gardés tels
          qu'envoyés.
        </p>
      ) : null}
      {leavingBare ? <NoCvWarning /> : null}
      <button type="submit" disabled={pending} className={secondary}>
        {pending
          ? "Enregistrement…"
          : freezing
            ? "Figer le CV et changer le statut"
            : "Changer le statut"}
      </button>
    </form>
  );
}

/** Told before a Candidature leaves without a CV: it warns, it does not block. */
export function NoCvWarning() {
  return (
    <p
      role="note"
      className="rounded-lg bg-accent-soft px-3 py-2 text-sm font-medium text-accent"
    >
      Aucun CV sur cette Candidature : une fois envoyée, vous ne pourrez plus en
      ajouter.
    </p>
  );
}

/** « Relancer » a Candidature sent: one Relance more, on a declared date. */
export function RelanceForm({
  action,
  today,
  undoMs,
}: {
  action: ChangeAction;
  today: string;
  undoMs: number;
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  useChangeToast(state, undoMs);
  return (
    <form
      action={formAction}
      aria-label="Relancer"
      className="flex flex-wrap items-end gap-3"
    >
      <div className="min-w-0 flex-1 sm:max-w-56">
        <TextField
          name="relanceAt"
          label="Date de la relance"
          type="date"
          defaultValue={today}
        />
      </div>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Enregistrement…" : "Relancer"}
      </button>
    </form>
  );
}

/**
 * The status of a Candidature in the Liste: chosen at once, dated today; « Annuler »
 * undoes a wrong choice. A draft CV is frozen from the Candidature's page only.
 */
export function ListStatusMenu({
  action,
  current,
  statuses,
  label,
  undoMs,
  bare = false,
}: {
  action: ChangeAction;
  current: CandidatureStatus;
  statuses: Option[];
  /** The Candidature, as named in the list. */
  label: string;
  undoMs: number;
  /** Without the room of a card of the Liste: on a card of the Kanban. */
  bare?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  useChangeToast(state, undoMs);
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={form}
      action={formAction}
      className={bare ? undefined : "px-2.5 pb-2"}
    >
      <label htmlFor={id} className="sr-only">
        Statut de « {label} »
      </label>
      <select
        id={id}
        name="status"
        value={current}
        disabled={pending}
        onChange={(event) => {
          if (event.currentTarget.value !== current) {
            form.current?.requestSubmit();
          }
        }}
        className={`min-h-9 max-w-full rounded-full px-3 text-xs font-semibold focus:shadow-[0_0_0_2px_var(--accent)] ${toneClasses[candidatureStatusTones[current]]}`}
      >
        {statuses.map((status) => (
          <option key={status.value} value={status.value}>
            {status.label}
          </option>
        ))}
      </select>
    </form>
  );
}

/** Changes the CV sent with a Candidature, or takes it away. */
export function CvChangeForm({
  action,
  current,
  cvs,
}: {
  action: (
    previous: CvChangeState,
    formData: FormData,
  ) => Promise<CvChangeState>;
  current: string;
  cvs: Option[];
}) {
  const [state, formAction, pending] = useActionState(action, { count: 0 });
  const told = useRef(state.count);
  useEffect(() => {
    if (told.current === state.count) return;
    told.current = state.count;
    if (state.done) showToast("success", state.done);
    if (state.error) showToast("error", state.error);
  });
  return (
    <form
      action={formAction}
      aria-label="Changer le CV"
      className="flex flex-wrap items-end gap-3"
    >
      <div className="min-w-0 flex-1">
        <SelectField
          name="cv"
          label="Autre CV"
          defaultValue={current}
          options={[{ value: "", label: "Aucun CV" }, ...cvs]}
        />
      </div>
      <button type="submit" disabled={pending} className={secondary}>
        {pending ? "Enregistrement…" : "Changer le CV"}
      </button>
    </form>
  );
}

/** The free notes of a Candidature: contacts, exchanges, impressions. */
export function NotesForm({
  action,
  notes,
}: {
  action: EntryAction;
  notes: string;
}) {
  return (
    <EntryForm
      action={action}
      initial={{ notes }}
      label="Notes"
      languages={false}
      savedMessage="Notes enregistrées."
      fields={(values, errors) => (
        <TextField
          name="notes"
          label="Notes"
          hint="Privées : un contact, un échange, une impression."
          defaultValue={valueAt(values, "notes")}
          errors={errors}
          multiline
          rows={5}
        />
      )}
    />
  );
}
