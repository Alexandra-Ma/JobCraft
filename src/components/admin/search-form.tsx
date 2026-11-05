"use client";

import { useId, useRef, useState } from "react";
import { type FieldErrors, valueAt } from "@/admin/form";
import type { Commune } from "@/admin/search-actions";
import {
  contractLabels,
  contracts,
  maxAgeLabels,
  maxAges,
  workModeLabels,
  workModes,
} from "@/search/criteria";
import { type EntryAction, EntryForm } from "./entry-form";
import { SelectField, TextField } from "./fields";

/** A Plateforme in the form: those without a Connecteur cannot be ticked. */
export type PlateformeChoice = { id: number; name: string; connected: boolean };

/** The values of a list field (`contracts.0`, `contracts.1`…), as strings. */
const listAt = (values: unknown, name: string): string[] => {
  if (!values || typeof values !== "object" || !(name in values)) return [];
  const list: unknown = Object.entries(values).find(
    ([key]) => key === name,
  )?.[1];
  return Array.isArray(list) ? list.map(String) : [];
};

/** The form of a Recherche: its criteria, its Plateformes, its pause. */
export function SearchForm({
  action,
  initial,
  plateformes,
  findCommunes,
}: {
  action: EntryAction;
  initial: unknown;
  plateformes: PlateformeChoice[];
  findCommunes: (query: string) => Promise<Commune[]>;
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Profil de recherche"
      languages={false}
      savedMessage="Profil de recherche enregistré."
      fields={(values, errors) => (
        <>
          <TextField
            name="name"
            label="Nom"
            hint="Pour le reconnaître parmi les autres : « Développeur React »."
            defaultValue={valueAt(values, "name")}
            errors={errors}
            required
          />
          <TextField
            name="keywords"
            label="Mots-clés"
            hint="Ce que vous taperiez dans la recherche de la Plateforme : « développeur web »."
            defaultValue={valueAt(values, "keywords")}
            errors={errors}
            required
          />
          <LocationFields
            values={values}
            errors={errors}
            findCommunes={findCommunes}
          />
          <Choices
            name="contracts"
            legend="Contrats"
            hint="Aucun coché : tous les contrats."
            options={contracts.map((value) => ({
              value,
              label: contractLabels[value],
            }))}
            checked={listAt(values, "contracts")}
            errors={errors}
          />
          <Choices
            name="workModes"
            legend="Modes de travail"
            hint="Aucun coché : tous les modes de travail."
            options={workModes.map((value) => ({
              value,
              label: workModeLabels[value],
            }))}
            checked={listAt(values, "workModes")}
            errors={errors}
          />
          <SelectField
            name="maxAge"
            label="Offres publiées depuis"
            defaultValue={valueAt(values, "maxAge") || "day"}
            errors={errors}
            options={maxAges.map((value) => ({
              value,
              label: maxAgeLabels[value],
            }))}
          />
          <TextField
            name="excludedWords"
            label="Mots exclus (facultatif)"
            hint="Séparés par des virgules. Une offre dont l'intitulé en contient un n'est pas gardée : « senior, stage »."
            defaultValue={valueAt(values, "excludedWords")}
            errors={errors}
          />
          <TextField
            name="excludedCompanies"
            label="Entreprises exclues (facultatif)"
            hint="Séparées par des virgules."
            defaultValue={valueAt(values, "excludedCompanies")}
            errors={errors}
          />
          <Choices
            name="plateformes"
            legend="Plateformes"
            hint="Où la Recherche passe chaque matin. Une Plateforme grisée n'a pas encore de Connecteur."
            options={plateformes.map((plateforme) => ({
              value: String(plateforme.id),
              label: plateforme.name,
              disabled: !plateforme.connected,
            }))}
            checked={listAt(values, "plateformes")}
            errors={errors}
          />
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <input
              type="checkbox"
              name="paused"
              defaultChecked={valueAt(values, "paused") === "on"}
              className="size-5 accent-[var(--accent)]"
            />
            En pause : la Recherche passe sans lui tant qu'il l'est
          </label>
        </>
      )}
    />
  );
}

/** Checkboxes of one list, each named by its place (`contracts.0`). */
function Choices({
  name,
  legend,
  hint,
  options,
  checked,
  errors,
}: {
  name: string;
  legend: string;
  hint: string;
  options: { value: string; label: string; disabled?: boolean }[];
  checked: string[];
  errors?: FieldErrors;
}) {
  const error = errors?.[name];
  const id = useId();
  return (
    <fieldset
      className="space-y-2"
      aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
    >
      <legend className="font-medium">{legend}</legend>
      <p id={`${id}-hint`} className="text-sm text-muted">
        {hint}
      </p>
      <div className="flex flex-wrap gap-x-5">
        {options.map((option, index) => (
          <label
            key={option.value}
            className={`flex min-h-11 items-center gap-2 ${option.disabled ? "text-muted" : ""}`}
          >
            <input
              type="checkbox"
              name={`${name}.${index}`}
              value={option.value}
              defaultChecked={checked.includes(option.value)}
              disabled={option.disabled}
              className="size-5 accent-[var(--accent)]"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

const communeLabel = (commune: Commune) =>
  `${commune.name} (${commune.departement})`;

/**
 * Where the Recherche looks: a commune chosen in the official list, as you type, with
 * a radius; or the whole of France. Only a commune of the list is kept.
 */
function LocationFields({
  values,
  errors,
  findCommunes,
}: {
  values: unknown;
  errors?: FieldErrors;
  findCommunes: (query: string) => Promise<Commune[]>;
}) {
  const listId = useId();
  const [kind, setKind] = useState(
    valueAt(values, "location.kind") === "france" ? "france" : "commune",
  );
  const initial =
    valueAt(values, "location.insee") === ""
      ? undefined
      : {
          name: valueAt(values, "location.name"),
          insee: valueAt(values, "location.insee"),
          departement: valueAt(values, "location.departement"),
        };
  const [chosen, setChosen] = useState<Commune | undefined>(initial);
  const [suggestions, setSuggestions] = useState<Commune[]>(
    initial ? [initial] : [],
  );
  // Only the answer to the last text typed is shown.
  const asked = useRef("");

  async function suggest(text: string) {
    setChosen(suggestions.find((commune) => communeLabel(commune) === text));
    asked.current = text;
    if (text.trim().length < 2) return;
    const found = await findCommunes(text);
    if (asked.current !== text) return;
    setSuggestions(found);
    setChosen(found.find((commune) => communeLabel(commune) === text));
  }

  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">Lieu</legend>
      <div className="flex flex-wrap gap-x-5">
        {(
          [
            ["commune", "Autour d'une commune"],
            ["france", "France entière"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name="location.kind"
              value={value}
              checked={kind === value}
              onChange={() => setKind(value)}
              className="size-5 accent-[var(--accent)]"
            />
            {label}
          </label>
        ))}
      </div>
      {kind === "commune" ? (
        <>
          <div className="space-y-1">
            <label htmlFor="field-location.label" className="block font-medium">
              Commune
            </label>
            <p id="field-location.label-hint" className="text-sm text-muted">
              Tapez son nom, puis choisissez-la dans la liste.
            </p>
            <input
              id="field-location.label"
              name="location.label"
              list={listId}
              autoComplete="off"
              defaultValue={valueAt(values, "location.label")}
              onInput={(event) => suggest(event.currentTarget.value)}
              aria-invalid={errors?.["location.label"] ? true : undefined}
              aria-describedby={`field-location.label-hint${errors?.["location.label"] ? " field-location.label-error" : ""}`}
              className="block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)] aria-[invalid=true]:shadow-[0_0_0_2px_var(--error)]"
            />
            <datalist id={listId}>
              {suggestions.map((commune) => (
                <option key={commune.insee} value={communeLabel(commune)} />
              ))}
            </datalist>
            {errors?.["location.label"] ? (
              <p id="field-location.label-error" className="text-sm text-error">
                {errors["location.label"]}
              </p>
            ) : null}
            {chosen ? (
              <>
                <input type="hidden" name="location.name" value={chosen.name} />
                <input
                  type="hidden"
                  name="location.insee"
                  value={chosen.insee}
                />
                <input
                  type="hidden"
                  name="location.departement"
                  value={chosen.departement}
                />
              </>
            ) : null}
          </div>
          <TextField
            name="radiusKm"
            label="Rayon, en km (facultatif)"
            hint="Autour de la commune, jusqu'à 200 km."
            defaultValue={valueAt(values, "radiusKm")}
            errors={errors}
            inputMode="numeric"
          />
        </>
      ) : null}
    </fieldset>
  );
}
