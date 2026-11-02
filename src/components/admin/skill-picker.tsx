"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { FieldErrors } from "@/admin/form";
import type { SkillChoice, SkillChoices } from "@/admin/skill-choices";
import { Combobox } from "./combobox";

/** A Skill to create on save, in the category of that identifier. */
type NewSkill = { label: string; category: string };

/** Lower case, without accents: « réact » finds « React ». */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** The Skills to create read back from a refused submission (`newSkills.N.…`). */
function newSkillsOf(values: unknown): NewSkill[] {
  if (!values || typeof values !== "object" || !("newSkills" in values)) {
    return [];
  }
  const list = values.newSkills;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item: unknown) => {
    if (!item || typeof item !== "object") return [];
    const label = "label" in item ? item.label : undefined;
    const category = "category" in item ? item.category : undefined;
    return typeof label === "string" && typeof category === "string"
      ? [{ label, category }]
      : [];
  });
}

const nameOf = (skill: SkillChoice) =>
  skill.private ? `${skill.label} (privée)` : skill.label;

/**
 * Les Compétences citées par une Expérience ou un Projet : on les cherche par leur nom
 * (ou un synonyme), on les retire d'un clic, et un nom inconnu se crée sur place, avec
 * sa catégorie. Elle n'est créée qu'à l'enregistrement, dans la même écriture.
 * Les Compétences liées sont rangées par catégorie, dans l'ordre du site ; l'ordre
 * enregistré reste celui des liens (les nouvelles à la suite).
 */
export function SkillPicker({
  skills: { categories, skills },
  selected: initialSelected,
  values,
  errors,
}: {
  skills: SkillChoices;
  selected: string[];
  /** The form's values, for the Skills to create after a refused submission. */
  values: unknown;
  errors?: FieldErrors;
}) {
  const [selected, setSelected] = useState(initialSelected);
  const [created, setCreated] = useState(() => newSkillsOf(values));
  const [query, setQuery] = useState("");
  // The name being created, while its category is chosen.
  const [naming, setNaming] = useState<string | null>(null);
  const [category, setCategory] = useState(categories[0]?.id ?? "");
  // Back from naming a new Skill: the search again, open for the next one.
  const [returned, setReturned] = useState(false);
  const categorySelect = useRef<HTMLSelectElement>(null);
  const id = useId();

  useEffect(() => {
    if (naming !== null) categorySelect.current?.focus();
  }, [naming]);

  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const words = fold(query);
  // Every Skill not linked yet, narrowed down as one types: nobody remembers them all.
  const suggestions = skills.filter(
    (skill) =>
      !selected.includes(skill.id) &&
      (words === "" ||
        [skill.label, ...skill.aliases].some((name) =>
          fold(name).includes(words),
        )),
  );
  const known =
    skills.some((skill) =>
      [skill.label, ...skill.aliases].some((name) => fold(name) === words),
    ) || created.some((skill) => fold(skill.label) === words);

  const confirmCreation = () => {
    if (naming === null) return;
    setCreated([...created, { label: naming, category }]);
    setNaming(null);
    setQuery("");
    setReturned(true);
  };

  const cancelCreation = () => {
    setNaming(null);
    setReturned(true);
  };

  // Linked Skills, by category in the order of the site.
  const groups = [
    ...categories.map((group) => ({
      title: group.label,
      linked: skills
        .filter(
          (skill) => skill.category === group.id && selected.includes(skill.id),
        )
        .map((skill) => ({ id: skill.id, label: nameOf(skill) })),
      created: created.filter((skill) => skill.category === group.id),
    })),
    // Not in the list of Skills (saved meanwhile): shown by identifier.
    {
      title: "Autres",
      linked: selected
        .filter((skillId) => !byId.has(skillId))
        .map((skillId) => ({ id: skillId, label: skillId })),
      created: [],
    },
  ].filter((group) => group.linked.length + group.created.length > 0);

  const tagClass =
    "inline-flex min-h-8 items-center gap-1 rounded-full bg-accent-soft py-0.5 pr-0.5 pl-3 text-sm font-medium text-accent";
  const removeClass =
    "inline-flex size-7 items-center justify-center rounded-full hover:bg-surface";

  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">Compétences mises en œuvre</legend>
      {errors?.skills ? (
        <p id={`${id}-error`} className="text-sm text-error">
          {errors.skills}
        </p>
      ) : null}

      {/* What is sent: the links in their order, then the Skills to create. */}
      {selected.map((skillId, index) => (
        <input
          key={skillId}
          type="hidden"
          name={`skills.${index}`}
          value={skillId}
        />
      ))}
      {created.map((skill, index) => (
        <span key={skill.label} hidden>
          <input
            type="hidden"
            name={`newSkills.${index}.label`}
            value={skill.label}
          />
          <input
            type="hidden"
            name={`newSkills.${index}.category`}
            value={skill.category}
          />
        </span>
      ))}

      {groups.length === 0 ? (
        <p className="text-muted">Aucune Compétence liée.</p>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                {group.title}
              </p>
              <ul
                aria-label={`Compétences liées : ${group.title}`}
                className="m-0 flex list-none flex-wrap gap-1.5 p-0"
              >
                {group.linked.map((skill) => (
                  <li key={skill.id} className={tagClass}>
                    {skill.label}
                    <button
                      type="button"
                      aria-label={`Retirer ${skill.label}`}
                      onClick={() =>
                        setSelected(
                          selected.filter((item) => item !== skill.id),
                        )
                      }
                      className={removeClass}
                    >
                      <X aria-hidden="true" size={14} strokeWidth={2} />
                    </button>
                  </li>
                ))}
                {group.created.map((skill) => (
                  <li key={`new-${skill.label}`} className={tagClass}>
                    {skill.label}
                    <span className="rounded-full bg-surface px-1.5 text-xs text-muted">
                      à créer
                    </span>
                    <button
                      type="button"
                      aria-label={`Retirer ${skill.label}`}
                      onClick={() =>
                        setCreated(created.filter((item) => item !== skill))
                      }
                      className={removeClass}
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

      {naming === null ? (
        <Combobox
          label="Ajouter une Compétence"
          placeholder="Rechercher par nom…"
          query={query}
          onQueryChange={setQuery}
          groups={categories.map((group) => ({
            id: group.id,
            label: group.label,
            options: suggestions
              .filter((skill) => skill.category === group.id)
              .map((skill) => ({ key: skill.id, label: nameOf(skill) })),
          }))}
          {...(words !== "" && !known
            ? {
                extra: {
                  label: `Créer la Compétence « ${query.trim()} »`,
                  onChoose: () => setNaming(query.trim()),
                },
              }
            : {})}
          onChoose={(skillId) => {
            setSelected([...selected, skillId]);
            setQuery("");
          }}
          {...(errors?.skills ? { describedBy: `${id}-error` } : {})}
          autoFocus={returned}
        />
      ) : (
        <fieldset className="rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]">
          <legend className="sr-only">Nouvelle Compétence</legend>
          <div className="space-y-3">
            <p className="font-medium text-ink">
              Nouvelle Compétence « {naming} »
            </p>
            <div className="space-y-1">
              <label htmlFor={`${id}-category`} className="block font-medium">
                Catégorie
              </label>
              <select
                ref={categorySelect}
                id={`${id}-category`}
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)]"
              >
                {categories.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-sm text-muted">
              Elle sera créée à l'enregistrement.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={confirmCreation}
                className="min-h-11 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
              >
                Ajouter « {naming} »
              </button>
              <button
                type="button"
                onClick={cancelCreation}
                className="min-h-11 rounded-full bg-surface px-5 font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
              >
                Annuler
              </button>
            </div>
          </div>
        </fieldset>
      )}
    </fieldset>
  );
}
