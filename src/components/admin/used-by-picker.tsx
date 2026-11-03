"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import type { FieldErrors } from "@/admin/form";
import type { UsedByChoice } from "@/admin/skill-choices";
import { listPaths } from "@/admin/usages";
import { Combobox } from "./combobox";

/** Lower case, without accents: « experience » finds « Expérience ». */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const keyOf = (choice: Pick<UsedByChoice, "collection" | "id">) =>
  `${choice.collection}.${choice.id}`;

/** The links read from the form's values (`usedBy.experiences.<id>`), as keys. */
function linkedOf(values: unknown): string[] {
  if (!values || typeof values !== "object" || !("usedBy" in values)) {
    return [];
  }
  const usedBy = values.usedBy;
  if (!usedBy || typeof usedBy !== "object") return [];
  return (["experiences", "projects"] as const).flatMap((collection) => {
    const ids = collection in usedBy ? Reflect.get(usedBy, collection) : {};
    return ids && typeof ids === "object"
      ? Object.keys(ids).map((id) => keyOf({ collection, id }))
      : [];
  });
}

const groupLabels = {
  experiences: "Expériences",
  projects: "Projets",
} as const;

/**
 * Les Expériences et les Projets qui citent la Compétence, depuis sa page (2026-11-02) :
 * on les cherche par leur nom, on les retire d'un clic. Enregistré avec la Compétence ;
 * une Expérience ou un Projet rattaché la reçoit à la fin de ses Compétences.
 */
export function UsedByPicker({
  choices,
  values,
  errors,
}: {
  choices: UsedByChoice[];
  values: unknown;
  errors?: FieldErrors;
}) {
  const [linked, setLinked] = useState(() => linkedOf(values));
  const [query, setQuery] = useState("");
  const id = useId();

  const words = fold(query);
  const suggestions = choices.filter(
    (choice) =>
      !linked.includes(keyOf(choice)) &&
      (words === "" || fold(choice.label).includes(words)),
  );
  const groups = (["experiences", "projects"] as const)
    .map((collection) => ({
      collection,
      title: groupLabels[collection],
      items: choices.filter(
        (choice) =>
          choice.collection === collection && linked.includes(keyOf(choice)),
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">Utilisée par</legend>
      <p className="text-sm text-muted">
        Les Expériences et les Projets qui la citent. Rattachée, elle s'ajoute à
        la fin de leurs Compétences.
      </p>
      {errors?.usedBy ? (
        <p id={`${id}-error`} className="text-sm text-error">
          {errors.usedBy}
        </p>
      ) : null}

      {/* What is sent: one field a link, and a mark that the links were sent at all. */}
      <input type="hidden" name="usedBy.sent" value="1" />
      {linked.map((key) => (
        <input key={key} type="hidden" name={`usedBy.${key}`} value="1" />
      ))}

      {groups.length === 0 ? (
        <p className="text-muted">
          Citée par aucune Expérience ni aucun Projet.
        </p>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <div key={group.collection} className="space-y-1">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                {group.title}
              </p>
              <ul
                aria-label={`Utilisée par : ${group.title}`}
                className="m-0 flex list-none flex-wrap gap-1.5 p-0"
              >
                {group.items.map((choice) => (
                  <li
                    key={choice.id}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full bg-accent-soft py-0.5 pr-0.5 pl-3 text-sm font-medium text-accent"
                  >
                    <Link
                      href={`${listPaths[choice.collection]}/${choice.id}`}
                      className="text-accent underline-offset-2 hover:underline"
                    >
                      {choice.label}
                    </Link>
                    <button
                      type="button"
                      aria-label={`Retirer ${choice.label}`}
                      onClick={() =>
                        setLinked(linked.filter((key) => key !== keyOf(choice)))
                      }
                      className="inline-flex size-7 items-center justify-center rounded-full hover:bg-surface"
                    >
                      <X aria-hidden="true" size={14} strokeWidth={2} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <Combobox
        label="Rattacher à une Expérience ou un Projet"
        placeholder="Rechercher par nom…"
        query={query}
        onQueryChange={setQuery}
        groups={(["experiences", "projects"] as const).map((collection) => ({
          id: collection,
          label: groupLabels[collection],
          options: suggestions
            .filter((choice) => choice.collection === collection)
            .map((choice) => ({ key: keyOf(choice), label: choice.label })),
        }))}
        onChoose={(key) => {
          setLinked([...linked, key]);
          setQuery("");
        }}
        {...(errors?.usedBy ? { describedBy: `${id}-error` } : {})}
      />
    </fieldset>
  );
}
