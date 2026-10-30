"use client";

import { Check, LoaderCircle } from "lucide-react";
import {
  cancelGenerationAction,
  restartGenerationAction,
} from "@/admin/cv-actions";
import { type GenerationState, useGeneration } from "./generations";

const steps: { step: NonNullable<GenerationState["step"]>; label: string }[] = [
  { step: "analysis", label: "Analyse de la Cible" },
  { step: "selection", label: "Sélection dans le Corpus" },
  { step: "writing", label: "Rédaction" },
  { step: "report", label: "Rapport" },
];

/**
 * A generation under way, followed live: its steps, and « Annuler ». Failed or
 * cancelled: why, and « Relancer ». Alexandra can leave the page meanwhile.
 */
export function GenerationProgress({
  id,
  initial,
  failure,
}: {
  id: number;
  initial: Pick<GenerationState, "generation" | "step">;
  failure?: string;
}) {
  const live = useGeneration(id);
  const { generation, step } = live ?? initial;
  const reached = steps.findIndex((item) => item.step === step);

  if (generation === "failed" || generation === "cancelled") {
    return (
      <section
        aria-labelledby="generation"
        className="space-y-3 rounded-xl bg-surface p-5 shadow-[0_0_0_1px_var(--line)]"
      >
        <h2 id="generation" className="text-lg font-semibold">
          {generation === "failed"
            ? "La génération a échoué"
            : "Génération annulée"}
        </h2>
        {generation === "failed" && failure ? (
          <p className="text-muted">{failure}</p>
        ) : null}
        <form action={restartGenerationAction.bind(null, id)}>
          <button
            type="submit"
            className="min-h-11 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover"
          >
            Relancer
          </button>
        </form>
      </section>
    );
  }

  if (generation !== "running") return null;

  return (
    <section
      aria-labelledby="generation"
      className="space-y-4 rounded-xl bg-surface p-5 shadow-[0_0_0_1px_var(--line)]"
    >
      <h2 id="generation" className="text-lg font-semibold">
        Génération en cours
      </h2>
      <p className="text-muted">
        Vous pouvez quitter cette page : vous serez prévenue à la fin, où que
        vous soyez dans le Backoffice.
      </p>
      <ol aria-label="Étapes" className="m-0 list-none space-y-2 p-0">
        {steps.map((item, index) => {
          const state =
            index < reached
              ? "done"
              : index === reached
                ? "current"
                : "pending";
          return (
            <li
              key={item.step}
              aria-current={state === "current" ? "step" : undefined}
              className={`flex items-center gap-2 ${state === "pending" ? "text-muted" : "text-ink"} ${state === "current" ? "font-semibold" : ""}`}
            >
              {state === "done" ? (
                <Check aria-hidden="true" size={16} className="text-success" />
              ) : state === "current" ? (
                <LoaderCircle
                  aria-hidden="true"
                  size={16}
                  className="animate-spin text-accent motion-reduce:animate-none"
                />
              ) : (
                <span aria-hidden="true" className="inline-block size-4" />
              )}
              {item.label}
              <span className="sr-only">
                {state === "done"
                  ? " (terminée)"
                  : state === "current"
                    ? " (en cours)"
                    : ""}
              </span>
            </li>
          );
        })}
      </ol>
      <form action={cancelGenerationAction.bind(null, id)}>
        <button
          type="submit"
          className="min-h-11 rounded-full bg-surface px-5 font-medium text-error shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
        >
          Annuler la génération
        </button>
      </form>
    </section>
  );
}
