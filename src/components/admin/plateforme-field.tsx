"use client";

import { useId, useState } from "react";
import { foldName } from "@/generator/plateforme";
import { Option } from "./listbox-option";

/**
 * La Plateforme d'une Annonce : on la cherche par son nom, et un nom inconnu crée une
 * Plateforme à l'enregistrement, proposée ensuite. Facultative (offre transmise par
 * quelqu'un). `value` est contrôlée par le formulaire, qui la présélectionne d'après
 * le lien de l'offre.
 */
export function PlateformeField({
  names,
  value,
  onChange,
  error,
}: {
  names: string[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const inputId = `${id}-plateforme`;
  const listId = `${id}-suggestions`;
  const hintId = `${id}-hint`;

  const words = foldName(value);
  const suggestions = names.filter(
    (name) => words === "" || foldName(name).includes(words),
  );
  const known = names.some((name) => foldName(name) === words);
  const options = [
    ...suggestions.map((name) => ({ name, created: false })),
    ...(words !== "" && !known ? [{ name: value.trim(), created: true }] : []),
  ];
  const expanded = open && options.length > 0;

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.name);
    setOpen(false);
  };

  return (
    <div className="relative space-y-1">
      <label htmlFor={inputId} className="block font-medium">
        Plateforme (facultatif)
      </label>
      <p id={hintId} className="text-sm text-muted">
        Le site où l'offre est publiée. Un nom nouveau sera proposé la prochaine
        fois.
      </p>
      <input
        id={inputId}
        name="plateforme"
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded ? `${id}-option-${active}` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${hintId} ${id}-error` : hintId}
        placeholder="LinkedIn, Welcome to the Jungle…"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (options.length === 0) return;
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((active + step + options.length) % options.length);
          } else if (event.key === "Enter" && expanded) {
            // Chooses, without submitting the form.
            event.preventDefault();
            choose(active);
          } else if (event.key === "Escape" && expanded) {
            event.preventDefault();
            setOpen(false);
          }
        }}
        className="block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)] aria-[invalid=true]:shadow-[0_0_0_2px_var(--error)]"
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error">
          {error}
        </p>
      ) : null}
      <div
        id={listId}
        role="listbox"
        aria-label="Plateformes"
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-y-auto rounded-lg bg-surface p-0 shadow-[0_0_0_1px_var(--line),0_8px_24px_rgba(11,27,51,0.12)]"
      >
        {options.map((option, index) => (
          <Option
            key={option.created ? "new" : option.name}
            id={`${id}-option-${index}`}
            active={index === active}
            onChoose={() => choose(index)}
            onHover={() => setActive(index)}
          >
            {option.created
              ? `Nouvelle Plateforme « ${option.name} »`
              : option.name}
          </Option>
        ))}
      </div>
    </div>
  );
}
