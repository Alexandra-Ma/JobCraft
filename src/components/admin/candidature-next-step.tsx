"use client";

import { useActionState, useState } from "react";
import type { NextStep, StepAction } from "@/admin/candidature-next-step";
import type { ChangeState } from "@/admin/candidature-tracking-actions";
import { NoCvWarning, useChangeToast } from "./candidature-tracking";
import { SelectField, TextField } from "./fields";

type ChangeAction = (
  previous: ChangeState,
  formData: FormData,
) => Promise<ChangeState>;

const primaryClass =
  "inline-flex min-h-11 items-center rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";
const secondaryClass =
  "inline-flex min-h-11 items-center rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

/** The text of a field of the form, empty when it is not one. */
const textOf = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

/**
 * The buttons of the « Prochaine étape » of a Candidature: one date for all of them,
 * the full button, those beside it, the answers it may have got, and « Autre statut… »
 * for every other status. A draft CV is frozen as the Candidature leaves.
 */
export function NextStepForm({
  changeStatus,
  relance,
  step,
  current,
  statuses,
  cvDraft,
  noCv,
  unfinished,
  today,
  undoMs,
}: {
  changeStatus: ChangeAction;
  relance: ChangeAction;
  step: NextStep;
  current: string;
  /** Every status, by its value; the current one is left out of « Autre statut… ». */
  statuses: { value: string; label: string }[];
  cvDraft: boolean;
  /** No CV on a Candidature still « à envoyer »: told before it leaves without one. */
  noCv: boolean;
  /** A letter or a message still to send with a Passage à compléter left: told, not blocked. */
  unfinished?: string;
  today: string;
  undoMs: number;
}) {
  // One form, one date: the button clicked says where it goes.
  const [state, formAction, pending] = useActionState(
    (previous: ChangeState, formData: FormData) => {
      const intent = textOf(formData, "intent");
      if (intent === "relance") {
        formData.set("relanceAt", textOf(formData, "declaredAt"));
        return relance(previous, formData);
      }
      if (intent === "other") formData.set("status", textOf(formData, "other"));
      return changeStatus(previous, formData);
    },
    { count: 0 },
  );
  useChangeToast(state, undoMs);
  const [otherOpen, setOtherOpen] = useState(false);
  const others = statuses.filter((status) => status.value !== current);

  const button = (action: StepAction, className: string) =>
    // « Générer un CV » is not a change of status: it has its own form, outside.
    action.kind === "generate" ? null : (
      <button
        key={action.label}
        type="submit"
        name={action.kind === "relance" ? "intent" : "status"}
        value={action.kind === "relance" ? "relance" : action.status}
        disabled={pending}
        className={className}
      >
        {action.label}
      </button>
    );

  return (
    <form
      action={formAction}
      aria-label="Prochaine étape"
      className="space-y-4"
    >
      {cvDraft ? <input type="hidden" name="freeze" value="1" /> : null}
      {noCv ? <NoCvWarning /> : null}
      {unfinished ? (
        <p
          role="note"
          className="rounded-lg bg-accent-soft px-3 py-2 text-sm font-medium text-accent"
        >
          {unfinished}
        </p>
      ) : null}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-44">
          <TextField
            name="declaredAt"
            label={current === "a-envoyer" ? "Envoyée le" : "Le"}
            type="date"
            defaultValue={today}
          />
        </div>
        {step.primary ? button(step.primary, primaryClass) : null}
        {step.secondary.map((action) => button(action, secondaryClass))}
      </div>
      {cvDraft ? (
        <p className="text-sm text-muted">
          Le CV est un brouillon : il sera figé à l'envoi.
        </p>
      ) : null}
      {step.answers.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-line-soft pt-4">
          <span className="mr-1 font-medium">Une réponse ?</span>
          {step.answers.map((action) => button(action, secondaryClass))}
        </div>
      ) : null}
      <div>
        <button
          type="button"
          aria-expanded={otherOpen}
          onClick={() => setOtherOpen((open) => !open)}
          className="min-h-11 font-medium text-accent underline"
        >
          Autre statut…
        </button>
        {otherOpen ? (
          <div className="mt-2 flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 sm:max-w-56">
              <SelectField
                name="other"
                label="Nouveau statut"
                defaultValue={others[0]?.value ?? ""}
                options={others}
              />
            </div>
            <button
              type="submit"
              name="intent"
              value="other"
              disabled={pending}
              className={secondaryClass}
            >
              Changer le statut
            </button>
          </div>
        ) : null}
      </div>
    </form>
  );
}
