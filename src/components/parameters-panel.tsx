"use client";

import { useEffect, useId, useState } from "react";
import type { ParameterValues, RouteParameter } from "@/lib/routes";

const allOption = "";

/** Au-delà de ce nombre de valeurs, une liste déroulante remplace les pastilles. */
const maxChips = 8;

function SelectField({
  parameter,
  value,
  onChange,
}: {
  parameter: RouteParameter;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] text-muted">
        <span className="font-mono font-medium text-ink">{parameter.name}</span>{" "}
        · {parameter.description}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-9 rounded-[10px] bg-surface px-2.5 font-mono text-[13px] text-ink shadow-[0_0_0_1px_var(--line)]"
      >
        {parameter.defaultValue ? null : <option value="">tous</option>}
        {parameter.options?.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

function ChoiceField({
  parameter,
  value,
  onChange,
}: {
  parameter: RouteParameter;
  value: string;
  onChange: (value: string) => void;
}) {
  // Sans valeur par défaut, un paramètre facultatif propose « tous » (non envoyé).
  const options = parameter.defaultValue
    ? (parameter.options ?? [])
    : [allOption, ...(parameter.options ?? [])];
  const selected = value || parameter.defaultValue || allOption;

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[13px] text-muted">
        <span className="font-mono font-medium text-ink">{parameter.name}</span>{" "}
        · {parameter.description}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const checked = option === selected;
          return (
            <label
              key={option || "all"}
              className={`inline-flex min-h-9 cursor-pointer items-center rounded-full px-3.5 font-mono text-[13px] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
                checked ? "bg-brand text-white" : "bg-neutral text-ink"
              }`}
            >
              <input
                type="radio"
                name={parameter.name}
                value={option}
                checked={checked}
                onChange={() =>
                  onChange(option === parameter.defaultValue ? "" : option)
                }
                className="sr-only"
              />
              {option || "tous"}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function TextField({
  parameter,
  value,
  onChange,
}: {
  parameter: RouteParameter;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(value);

  useEffect(() => setDraft(value), [value]);

  // L'appel part quand la saisie marque une pause, pas à chaque frappe.
  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => onChange(draft.trim()), 400);
    return () => clearTimeout(timer);
  }, [draft, value, onChange]);

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] text-muted">
        <span className="font-mono font-medium text-ink">{parameter.name}</span>{" "}
        · {parameter.description}
        {parameter.required ? (
          <span className="text-error"> (obligatoire)</span>
        ) : null}
      </label>
      <input
        id={id}
        value={draft}
        placeholder={parameter.example ? `ex. ${parameter.example}` : undefined}
        aria-invalid={parameter.required && draft.trim() === ""}
        onChange={(event) => setDraft(event.target.value)}
        className="min-h-9 rounded-[10px] bg-surface px-3 font-mono text-[13px] text-ink shadow-[0_0_0_1px_var(--line)] aria-invalid:shadow-[0_0_0_2px_var(--error)]"
      />
    </div>
  );
}

/** Paramètres de la Route, modifiables comme dans Swagger ; chaque changement relance l'appel. */
export function ParametersPanel({
  parameters,
  values,
  onChange,
}: {
  parameters: RouteParameter[];
  values: ParameterValues;
  onChange: (name: string, value: string) => void;
}) {
  const headingId = useId();
  if (parameters.length === 0) return null;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3.5 rounded-2xl bg-surface px-6 py-5 shadow-[0_0_0_1px_var(--line-soft)] print:hidden"
    >
      <h2 id={headingId} className="m-0 text-[15px] font-semibold">
        Paramètres
      </h2>
      <div className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
        {parameters.map((parameter) =>
          parameter.options && parameter.options.length > maxChips ? (
            <SelectField
              key={parameter.name}
              parameter={parameter}
              value={values[parameter.name] ?? ""}
              onChange={(value) => onChange(parameter.name, value)}
            />
          ) : parameter.options ? (
            <ChoiceField
              key={parameter.name}
              parameter={parameter}
              value={values[parameter.name] ?? ""}
              onChange={(value) => onChange(parameter.name, value)}
            />
          ) : (
            <TextField
              key={parameter.name}
              parameter={parameter}
              value={values[parameter.name] ?? ""}
              onChange={(value) => onChange(parameter.name, value)}
            />
          ),
        )}
      </div>
    </section>
  );
}
