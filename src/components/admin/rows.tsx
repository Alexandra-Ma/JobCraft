"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { type FieldErrors, slugify, valueAt } from "@/admin/form";
import { LocalizedField, PrivateBadge, TextField } from "./fields";

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Les lignes d'une liste éditable. Chaque ligne garde une clé stable : ses champs
 * (non contrôlés) la suivent quand on la déplace ou qu'on en supprime une autre.
 * Une ligne attachée par `rowRef` glisse jusqu'à sa nouvelle place quand on la
 * déplace (les autres aussi), puis s'éclaire un instant : l'œil suit l'échange.
 */
export function useRows<Value>(initial: Value[]) {
  const [rows, setRows] = useState(() =>
    initial.map((value, key) => ({ key, value })),
  );
  const [nextKey, setNextKey] = useState(initial.length);
  const elements = useRef(new Map<number, HTMLElement>());
  // Where the rows were before a move, and which one moved.
  const before = useRef<{ rects: Map<number, DOMRect>; moved: number } | null>(
    null,
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each change of order.
  useLayoutEffect(() => {
    const last = before.current;
    if (!last) return;
    before.current = null;
    const still = reducedMotion();
    for (const [key, element] of elements.current) {
      const was = last.rects.get(key);
      if (!was) continue;
      const shift = was.top - element.getBoundingClientRect().top;
      if (shift !== 0 && !still) {
        element.animate(
          [{ transform: `translateY(${shift}px)` }, { transform: "none" }],
          { duration: 300, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
      }
    }
    const moved = elements.current.get(last.moved);
    if (!moved) return;
    moved.scrollIntoView({
      block: "nearest",
      behavior: still ? "auto" : "smooth",
    });
    const highlight = getComputedStyle(document.documentElement)
      .getPropertyValue("--accent-soft")
      .trim();
    if (highlight && !still) {
      moved.animate(
        [
          { backgroundColor: highlight, offset: 0 },
          { backgroundColor: highlight, offset: 0.4 },
          { backgroundColor: getComputedStyle(moved).backgroundColor },
        ],
        { duration: 1200, easing: "ease-out" },
      );
    }
  }, [rows]);

  return {
    rows,
    add(value: Value) {
      setRows((current) => [...current, { key: nextKey, value }]);
      setNextKey(nextKey + 1);
    },
    /** Adds several rows at the end, in one go. */
    addAll(values: Value[]) {
      setRows((current) => [
        ...current,
        ...values.map((value, index) => ({ key: nextKey + index, value })),
      ]);
      setNextKey(nextKey + values.length);
    },
    /** Adds a row at a given place: an element that has its place in the order. */
    insert(value: Value, index: number) {
      setRows((current) => {
        const next = [...current];
        next.splice(index, 0, { key: nextKey, value });
        return next;
      });
      setNextKey(nextKey + 1);
    },
    remove(key: number) {
      setRows((current) => current.filter((row) => row.key !== key));
    },
    /** Attaches a row's element, for its move to show. */
    rowRef(key: number) {
      return (element: HTMLElement | null) => {
        if (element) elements.current.set(key, element);
        else elements.current.delete(key);
      };
    },
    move(from: number, to: number) {
      const moved = rows[from]?.key;
      if (moved !== undefined && elements.current.size > 0) {
        before.current = {
          moved,
          rects: new Map(
            [...elements.current].map(([key, element]) => [
              key,
              element.getBoundingClientRect(),
            ]),
          ),
        };
      }
      setRows((current) => {
        const next = [...current];
        const [row] = next.splice(from, 1);
        if (row) next.splice(to, 0, row);
        return next;
      });
    },
  };
}

/**
 * L'identifiant d'un nouvel élément, proposé à partir de son titre tant qu'on ne l'a pas
 * modifié à la main.
 */
export function useSuggestedId(initial: string) {
  const [id, setId] = useState(initial);
  const [edited, setEdited] = useState(initial !== "");
  return {
    id,
    edit(value: string) {
      setEdited(true);
      setId(value);
    },
    suggest(title: string) {
      if (!edited) setId(slugify(title));
    },
  };
}

export function RowButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: string;
  label?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 rounded-full bg-surface px-4 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** Monter, descendre, supprimer : les boutons d'une ligne, nommés d'après la ligne (« Monter le lien 2 »). */
export function RowControls({
  name,
  index,
  count,
  onMove,
  onRemove,
  compact = false,
}: {
  name: string;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  /** Icons only, for the title line of a block; their names stay the same. */
  compact?: boolean;
}) {
  const group = useRef<HTMLDivElement>(null);
  // Moved to the top (or the bottom), the button pressed is now disabled: the focus
  // goes to the other arrow instead of being lost.
  const moveTo = (to: number) => {
    onMove(index, to);
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (
        active === null ||
        active === document.body ||
        (active instanceof HTMLButtonElement && active.disabled)
      ) {
        group.current
          ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
          ?.focus();
      }
    });
  };
  if (compact) {
    const iconClass =
      "inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-neutral disabled:opacity-40";
    return (
      <div ref={group} className="flex shrink-0 gap-1">
        <button
          type="button"
          aria-label={`Monter ${name} ${index + 1}`}
          title="Monter"
          disabled={index === 0}
          onClick={() => moveTo(index - 1)}
          className={iconClass}
        >
          <ArrowUp aria-hidden="true" size={18} />
        </button>
        <button
          type="button"
          aria-label={`Descendre ${name} ${index + 1}`}
          title="Descendre"
          disabled={index === count - 1}
          onClick={() => moveTo(index + 1)}
          className={iconClass}
        >
          <ArrowDown aria-hidden="true" size={18} />
        </button>
        <button
          type="button"
          aria-label={`Supprimer ${name} ${index + 1}`}
          title="Supprimer"
          onClick={onRemove}
          className={`${iconClass} text-error`}
        >
          <Trash2 aria-hidden="true" size={18} />
        </button>
      </div>
    );
  }
  return (
    <div ref={group} className="flex flex-wrap gap-2">
      <RowButton
        label={`Monter ${name} ${index + 1}`}
        disabled={index === 0}
        onClick={() => moveTo(index - 1)}
      >
        Monter
      </RowButton>
      <RowButton
        label={`Descendre ${name} ${index + 1}`}
        disabled={index === count - 1}
        onClick={() => moveTo(index + 1)}
      >
        Descendre
      </RowButton>
      <RowButton label={`Supprimer ${name} ${index + 1}`} onClick={onRemove}>
        Supprimer
      </RowButton>
    </div>
  );
}

type TextListProps = {
  /** Chemin de la liste dans l'entité (`missions`). */
  name: string;
  legend: string;
  /** Comment nommer une ligne dans les boutons (« la mission »). */
  rowName: string;
  /** Le libellé d'une ligne (« Mission »), suivi de son numéro. */
  rowLabel: string;
  addLabel: string;
  initial: unknown[];
  errors?: FieldErrors;
  localized?: boolean;
  privateField?: boolean;
  hint?: string;
};

/** Une liste de textes (localisés ou non), à ajouter, réordonner et supprimer. */
export function TextList({
  name,
  legend,
  rowName,
  rowLabel,
  addLabel,
  initial,
  errors,
  localized = false,
  privateField = false,
  hint,
}: TextListProps) {
  const { rows, add, remove, move, rowRef } = useRows(initial);
  const error = errors?.[name];

  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">
        {legend}
        {privateField ? <PrivateBadge /> : null}
      </legend>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      {error ? <p className="text-sm text-error">{error}</p> : null}
      {rows.map(({ key, value }, index) => (
        <div
          key={key}
          ref={rowRef(key)}
          className="space-y-3 rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]"
        >
          {localized ? (
            <LocalizedField
              name={`${name}.${index}`}
              label={`${rowLabel} ${index + 1}`}
              values={{ fr: valueAt(value, "fr"), en: valueAt(value, "en") }}
              errors={errors}
            />
          ) : (
            <TextField
              name={`${name}.${index}`}
              label={`${rowLabel} ${index + 1}`}
              defaultValue={typeof value === "string" ? value : ""}
              errors={errors}
              required
            />
          )}
          <RowControls
            name={rowName}
            index={index}
            count={rows.length}
            onMove={move}
            onRemove={() => remove(key)}
          />
        </div>
      ))}
      <RowButton onClick={() => add(localized ? {} : "")}>{addLabel}</RowButton>
    </fieldset>
  );
}

/** Un groupe de champs, avec son titre ; pour structurer les longs formulaires. */
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-4 border-t border-line-soft pt-6">
      <legend className="text-lg font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}
