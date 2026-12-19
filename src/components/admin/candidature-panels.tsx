"use client";

import { Copy } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useId } from "react";
import type { Tone } from "@/admin/status-tones";
import { missingOf, passages, splitAtPassages } from "@/generator/passages";
import type { MessageState } from "./cover-text-card";
import { type PreviewTab, useCoverTextView } from "./cover-text-context";
import { StatusBadge } from "./status-badge";
import { showToast } from "./toaster";

const tabs: { id: PreviewTab; label: string }[] = [
  { id: "cv", label: "CV" },
  { id: "message", label: "Message" },
];

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-4 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

const strip = "border-t border-line-soft bg-page px-4 py-3 text-sm text-muted";

/**
 * What leaves with a Candidature, beside it: its CV (the panel it always had) and its
 * Message d'accompagnement, one tab each. The CV comes first.
 */
export function CandidaturePanels({
  cv,
  message,
  toSend,
}: {
  cv: ReactNode;
  message: MessageState | undefined;
  toSend: boolean;
}) {
  const { tab, showTab, message: typed } = useCoverTextView();
  const id = useId();
  const text = typed ?? message?.text ?? "";
  const left = passages(text);
  const state: { label: string; tone: Tone } =
    message?.generation === "running"
      ? { label: "en cours", tone: "neutral" }
      : text === ""
        ? { label: "à rédiger", tone: "neutral" }
        : left.length > 0
          ? { label: "à compléter", tone: "warning" }
          : { label: "prêt", tone: "success" };

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const next = tab === "cv" ? "message" : "cv";
    showTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="Ce qui part avec la Candidature"
        onKeyDown={move}
        className="flex flex-wrap gap-2"
      >
        {tabs.map(({ id: name, label }) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`${id}-tab-${name}`}
            aria-selected={tab === name}
            aria-controls={`${id}-panel-${name}`}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => showTab(name)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral aria-selected:bg-brand aria-selected:text-white aria-selected:shadow-none"
          >
            {label}
            {name === "message" ? (
              <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
            ) : null}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel-cv`}
        aria-labelledby={`${id}-tab-cv`}
        hidden={tab !== "cv"}
      >
        {cv}
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel-message`}
        aria-labelledby={`${id}-tab-message`}
        hidden={tab !== "message"}
      >
        <section
          aria-labelledby={`${id}-message`}
          className="overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--line)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3">
            <h2
              id={`${id}-message`}
              className="text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Message d'accompagnement
            </h2>
            {text === "" ? null : (
              <button
                type="button"
                disabled={left.length > 0}
                aria-describedby={left.length > 0 ? `${id}-blocked` : undefined}
                onClick={() => {
                  navigator.clipboard.writeText(text).then(
                    () => showToast("success", "Message copié."),
                    () =>
                      showToast(
                        "error",
                        "La copie a échoué : sélectionnez le texte à la main.",
                      ),
                  );
                }}
                className={button}
              >
                <Copy aria-hidden="true" size={16} />
                Copier
              </button>
            )}
          </div>
          {left.length > 0 ? (
            <p id={`${id}-blocked`} className={strip}>
              Indisponible tant qu'il reste un Passage à compléter :{" "}
              {left.map((passage) => `« ${missingOf(passage)} »`).join(", ")}.
            </p>
          ) : !toSend && text !== "" ? (
            <p className={strip}>
              Le message tel qu'envoyé : il ne change plus. Pour le corriger,
              repassez la Candidature à «&nbsp;à envoyer&nbsp;».
            </p>
          ) : null}
          <div className="space-y-3 border-t border-line-soft px-4 py-6">
            {message?.generation === "running" ? (
              <p className="text-muted">Message en cours de rédaction.</p>
            ) : text === "" ? (
              <p className="text-muted">
                Pas encore de message.
                {toSend
                  ? " Rédigez-le depuis «\u00a0Lettre et message\u00a0»."
                  : null}
              </p>
            ) : (
              <>
                <p className="m-0 whitespace-pre-wrap break-words rounded-2xl bg-page p-4">
                  {splitAtPassages(text).map((part, index) =>
                    part.passage ? (
                      <mark
                        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text have no other identity
                        key={index}
                        className="rounded bg-accent-soft px-1 font-medium text-accent"
                      >
                        {part.text}
                      </mark>
                    ) : (
                      part.text
                    ),
                  )}
                </p>
                <p className="text-sm text-muted">
                  À coller dans le champ de la Plateforme ou dans le corps d'un
                  e-mail.
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
