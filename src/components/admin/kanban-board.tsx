"use client";

import Link from "next/link";
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  type ChangeState,
  changeStatusAction,
  relanceAction,
} from "@/admin/candidature-tracking-actions";
import { candidatureStatusTones } from "@/admin/status-tones";
import type { CandidatureStatus } from "@/corpus/candidature-store";
import { ListStatusMenu, tellChange } from "./candidature-tracking";
import { StatusBadge } from "./status-badge";

type Option = { value: string; label: string };

/** A Candidature on the board, with what its card tells. */
export type KanbanCard = {
  id: number;
  href: string;
  label: string;
  detail: string;
  typeBadge: string;
  status: CandidatureStatus;
  /** Sent or relancée: one Relance more is possible. */
  relancable: boolean;
};

/** Where cards are dropped: one status, its cards. */
export type KanbanZone = {
  status: CandidatureStatus;
  label: string;
  cards: KanbanCard[];
};

/** A column: one status, or « Clôturées » with two zones (Refusée, Abandonnée). */
export type KanbanColumn = { key: string; title: string; zones: KanbanZone[] };

const secondary =
  "inline-flex min-h-9 items-center rounded-full bg-surface px-3 text-xs font-semibold text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

/** « Relancer » on a card: one Relance more, dated today; « Annuler » undoes it. */
function RelanceButton({
  id,
  label,
  undoMs,
}: {
  id: number;
  label: string;
  undoMs: number;
}) {
  const [state, formAction, pending] = useActionState(
    relanceAction.bind(null, id),
    { count: 0 },
  );
  const told = useRef(state.count);
  useEffect(() => {
    if (told.current === state.count) return;
    told.current = state.count;
    tellChange(state, undoMs);
  });
  return (
    <form action={formAction}>
      <button
        type="submit"
        disabled={pending}
        aria-label={`Relancer « ${label} »`}
        className={secondary}
      >
        Relancer
      </button>
    </form>
  );
}

/**
 * The Kanban of the Candidatures (ticket 08): a column for each status, « Clôturées »
 * for those refused or given up. A card moves by drag and drop (native, large screens)
 * or by its menu (keyboard, phones); dropped on « Relancée », it is one Relance more.
 * The server keeps the rule of the CV: a draft goes no further than « à envoyer ».
 * On a phone, one column at a time.
 */
export function KanbanBoard({
  columns,
  statuses,
  undoMs,
}: {
  columns: KanbanColumn[];
  statuses: Option[];
  undoMs: number;
}) {
  const [shown, setShown] = useState(columns[0]?.key ?? "");
  const [dragged, setDragged] = useState<KanbanCard | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const selectId = useId();

  const move = (card: KanbanCard, status: string) => {
    if (card.status === status) return;
    const data = new FormData();
    data.set("status", status);
    startTransition(async () => {
      const state: ChangeState = await changeStatusAction(
        card.id,
        { count: 0 },
        data,
      );
      tellChange(state, undoMs);
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1 md:hidden">
        <label htmlFor={selectId} className="block font-medium">
          Colonne
        </label>
        <select
          id={selectId}
          value={shown}
          onChange={(event) => setShown(event.currentTarget.value)}
          className="block min-h-11 w-full rounded-lg bg-surface px-3 text-ink shadow-[0_0_0_1px_var(--line)]"
        >
          {columns.map((column) => (
            <option key={column.key} value={column.key}>
              {column.title} ({count(column)})
            </option>
          ))}
        </select>
      </div>
      {/* Scrolled sideways on large screens: reachable with the keyboard, even with no card. */}
      <section
        aria-label="Tableau des Candidatures"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must take the focus (WCAG 2.1.1).
        tabIndex={0}
        className="rounded-lg md:flex md:gap-3 md:overflow-x-auto md:pb-2 focus-visible:outline-2 focus-visible:outline-accent"
      >
        {columns.map((column) => {
          const headingId = `colonne-${column.key}`;
          return (
            <section
              key={column.key}
              aria-labelledby={headingId}
              className={`space-y-2 rounded-xl bg-neutral/60 p-2 md:block md:w-64 md:shrink-0 ${shown === column.key ? "block" : "hidden"}`}
            >
              <h2
                id={headingId}
                className="flex items-baseline justify-between px-1 text-sm font-semibold"
              >
                <StatusBadge
                  tone={
                    column.zones.length === 1 && column.zones[0]
                      ? candidatureStatusTones[column.zones[0].status]
                      : "muted"
                  }
                >
                  {column.title}
                </StatusBadge>
                <span className="font-medium text-muted tabular-nums">
                  {count(column)}
                </span>
              </h2>
              {column.zones.map((zone) => {
                const target =
                  dragged !== null && dragged.status !== zone.status;
                return (
                  <div key={zone.status} className="space-y-1">
                    {column.zones.length > 1 ? (
                      <p className="m-0 px-1 text-xs">
                        <StatusBadge tone={candidatureStatusTones[zone.status]}>
                          {zone.label} · {zone.cards.length}
                        </StatusBadge>
                      </p>
                    ) : null}
                    {/* A drop zone for a pointer: the menu of each card does the same. */}
                    <ul
                      aria-label={zone.label}
                      data-status={zone.status}
                      onDragOver={(event) => {
                        if (!target) return;
                        event.preventDefault();
                        setOver(zone.status);
                      }}
                      onDragLeave={() => setOver(null)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setOver(null);
                        if (dragged) move(dragged, zone.status);
                        setDragged(null);
                      }}
                      className={`m-0 min-h-16 list-none space-y-2 rounded-lg p-1 ${over === zone.status ? "bg-accent-soft shadow-[inset_0_0_0_2px_var(--accent)]" : ""}`}
                    >
                      {zone.cards.map((card) => (
                        <li
                          key={card.id}
                          draggable
                          onDragStart={(event) => {
                            event.dataTransfer.effectAllowed = "move";
                            event.dataTransfer.setData(
                              "text/plain",
                              String(card.id),
                            );
                            setDragged(card);
                          }}
                          onDragEnd={() => {
                            setDragged(null);
                            setOver(null);
                          }}
                          className="space-y-2 rounded-lg bg-surface p-3 shadow-[0_0_0_1px_var(--line)] md:cursor-grab"
                        >
                          <Link
                            href={card.href}
                            className="block font-semibold text-ink no-underline [overflow-wrap:anywhere] hover:text-accent hover:underline"
                          >
                            {card.label}
                          </Link>
                          {card.detail ? (
                            <p className="m-0 text-[13px] text-muted">
                              {card.detail}
                            </p>
                          ) : null}
                          <span className="inline-block rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted">
                            {card.typeBadge}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <ListStatusMenu
                              action={changeStatusAction.bind(null, card.id)}
                              current={card.status}
                              statuses={statuses}
                              label={card.label}
                              undoMs={undoMs}
                              bare
                            />
                            {card.relancable ? (
                              <RelanceButton
                                id={card.id}
                                label={card.label}
                                undoMs={undoMs}
                              />
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </section>
          );
        })}
      </section>
    </div>
  );
}

const count = (column: KanbanColumn) =>
  column.zones.reduce((total, zone) => total + zone.cards.length, 0);
