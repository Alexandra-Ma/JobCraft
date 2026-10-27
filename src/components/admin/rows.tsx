"use client";

import { type ReactNode, useState } from "react";
import { type FieldErrors, slugify, valueAt } from "@/admin/form";
import { LocalizedField, PrivateBadge, TextField } from "./fields";

/**
 * Les lignes d'une liste éditable. Chaque ligne garde une clé stable : ses champs
 * (non contrôlés) la suivent quand on la déplace ou qu'on en supprime une autre.
 */
export function useRows<Value>(initial: Value[]) {
  const [rows, setRows] = useState(() =>
    initial.map((value, key) => ({ key, value })),
  );
  const [nextKey, setNextKey] = useState(initial.length);

  return {
    rows,
    add(value: Value) {
      setRows((current) => [...current, { key: nextKey, value }]);
      setNextKey(nextKey + 1);
    },
    remove(key: number) {
      setRows((current) => current.filter((row) => row.key !== key));
    },
    move(from: number, to: number) {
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
}: {
  name: string;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <RowButton
        label={`Monter ${name} ${index + 1}`}
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
      >
        Monter
      </RowButton>
      <RowButton
        label={`Descendre ${name} ${index + 1}`}
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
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
  const { rows, add, remove, move } = useRows(initial);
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
