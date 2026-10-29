"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { FieldErrors } from "@/admin/form";
import { categoryLabels } from "@/admin/labels";
import type { SkillChoice } from "@/admin/skill-choices";
import { type SkillCategory, skillCategories } from "@/corpus/schema";

type NewSkill = { label: string; category: SkillCategory };

/** Lower case, without accents: « réact » finds « React ». */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const isCategory = (value: string): value is SkillCategory =>
  skillCategories.some((category) => category === value);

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
    return typeof label === "string" &&
      typeof category === "string" &&
      isCategory(category)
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
  skills,
  selected: initialSelected,
  values,
  errors,
}: {
  skills: SkillChoice[];
  selected: string[];
  /** The form's values, for the Skills to create after a refused submission. */
  values: unknown;
  errors?: FieldErrors;
}) {
  const [selected, setSelected] = useState(initialSelected);
  const [created, setCreated] = useState(() => newSkillsOf(values));
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // The name being created, while its category is chosen.
  const [naming, setNaming] = useState<string | null>(null);
  const [category, setCategory] = useState<SkillCategory>(skillCategories[0]);
  const input = useRef<HTMLInputElement>(null);
  const categorySelect = useRef<HTMLSelectElement>(null);
  const id = useId();
  const listId = `${id}-suggestions`;

  useEffect(() => {
    if (naming !== null) categorySelect.current?.focus();
  }, [naming]);

  // The option reached with the arrows stays in sight in the scrolling list.
  useEffect(() => {
    document
      .getElementById(`${id}-option-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [id, active]);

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
  const options = [
    ...suggestions.map((skill) => ({ kind: "link" as const, skill })),
    ...(words !== "" && !known ? [{ kind: "create" as const }] : []),
  ];
  const expanded = open && options.length > 0;

  // Closed after a choice: open, the full list would cover the rest of the form.
  const link = (skillId: string) => {
    setSelected([...selected, skillId]);
    setQuery("");
    setActive(0);
    setOpen(false);
    input.current?.focus();
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    if (option.kind === "link") link(option.skill.id);
    else {
      setNaming(query.trim());
      setOpen(false);
    }
  };

  const confirmCreation = () => {
    if (naming === null) return;
    setCreated([...created, { label: naming, category }]);
    setNaming(null);
    setQuery("");
    setOpen(false);
    input.current?.focus();
  };

  const cancelCreation = () => {
    setNaming(null);
    setOpen(false);
    input.current?.focus();
  };

  // Linked Skills, by category in the order of the site.
  const groups = [
    ...skillCategories.map((group) => ({
      title: categoryLabels[group],
      linked: skills
        .filter(
          (skill) => skill.category === group && selected.includes(skill.id),
        )
        .map((skill) => ({ id: skill.id, label: nameOf(skill) })),
      created: created.filter((skill) => skill.category === group),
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
        <div className="relative space-y-1">
          <label htmlFor={`${id}-search`} className="block font-medium">
            Ajouter une Compétence
          </label>
          <input
            ref={input}
            id={`${id}-search`}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-activedescendant={
              expanded ? `${id}-option-${active}` : undefined
            }
            aria-describedby={errors?.skills ? `${id}-error` : undefined}
            placeholder="Rechercher par nom…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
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
              } else if (event.key === "Enter") {
                // Never submits the form from here.
                event.preventDefault();
                if (expanded) choose(active);
              } else if (event.key === "Escape" && expanded) {
                event.preventDefault();
                setOpen(false);
              }
            }}
            className="block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)]"
          />
          <div
            id={listId}
            role="listbox"
            aria-label="Suggestions"
            hidden={!expanded}
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-lg bg-surface p-0 shadow-[0_0_0_1px_var(--line),0_8px_24px_rgba(11,27,51,0.12)]"
          >
            {skillCategories.map((group) => {
              const inGroup = options.flatMap((option, index) =>
                option.kind === "link" && option.skill.category === group
                  ? [{ skill: option.skill, index }]
                  : [],
              );
              return inGroup.length === 0 ? null : (
                // biome-ignore lint/a11y/useSemanticElements: a group of options in a listbox, not a form fieldset.
                <div
                  key={group}
                  role="group"
                  aria-label={categoryLabels[group]}
                >
                  <div
                    aria-hidden="true"
                    className="sticky top-0 bg-surface px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase"
                  >
                    {categoryLabels[group]}
                  </div>
                  {inGroup.map(({ skill, index }) => (
                    <Option
                      key={skill.id}
                      id={`${id}-option-${index}`}
                      active={index === active}
                      onChoose={() => choose(index)}
                      onHover={() => setActive(index)}
                    >
                      {nameOf(skill)}
                    </Option>
                  ))}
                </div>
              );
            })}
            {options.at(-1)?.kind === "create" ? (
              <Option
                id={`${id}-option-${options.length - 1}`}
                active={active === options.length - 1}
                onChoose={() => choose(options.length - 1)}
                onHover={() => setActive(options.length - 1)}
              >
                Créer la Compétence « {query.trim()} »
              </Option>
            ) : null}
          </div>
        </div>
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
                onChange={(event) => {
                  if (isCategory(event.target.value))
                    setCategory(event.target.value);
                }}
                className="block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)]"
              >
                {skillCategories.map((option) => (
                  <option key={option} value={option}>
                    {categoryLabels[option]}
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

/** A suggestion: chosen with the mouse here, with the keyboard from the search field. */
function Option({
  id,
  active,
  onChoose,
  onHover,
  children,
}: {
  id: string;
  active: boolean;
  onChoose: () => void;
  onHover: () => void;
  children: ReactNode;
}) {
  return (
    // The keyboard stays in the search field (aria-activedescendant): the options are
    // neither focusable nor keyboard targets themselves.
    // biome-ignore lint/a11y/useFocusableInteractive: combobox pattern, see above.
    // biome-ignore lint/a11y/useKeyWithClickEvents: combobox pattern, see above.
    <div
      id={id}
      role="option"
      aria-selected={active}
      // Keeps the focus in the search field.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      onMouseEnter={onHover}
      // Scrolled into sight below the sticky category heading.
      className="flex min-h-11 scroll-mt-8 cursor-pointer items-center px-3 py-2 text-ink aria-selected:bg-accent-soft"
    >
      {children}
    </div>
  );
}
