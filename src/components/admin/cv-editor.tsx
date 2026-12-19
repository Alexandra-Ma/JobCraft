"use client";

import { ChevronRight } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import type { z } from "zod";
import type { FactOrigins } from "@/admin/fact-origins";
import type { FieldErrors } from "@/admin/form";
import { formToObject } from "@/admin/form";
import { type Bullet, type GeneratedCv, sectionTitles } from "@/generator/cv";
import { byRecency, type CvCatalog, reviewPool } from "@/generator/cv-catalog";
import {
  applyEdit,
  type CvEdit,
  cvEditSchema,
  looseSectionsSchema,
} from "@/generator/cv-edit";
import { period } from "@/generator/cv-layout";
import { CvDocument } from "./cv-document";
import { type EntryAction, EntryForm } from "./entry-form";
import { TextField } from "./fields";
import { cvPageAttribute, previewSlotAttribute } from "./preview-slot";
import { RowButton, RowControls, useRows } from "./rows";

type Section = z.infer<typeof looseSectionsSchema>[number];
type BulletValue = { text?: string; facts?: string[] };

/** A bullet of a CV, as the fields of the review start from it. */
const bulletValue = (bullet: Bullet): BulletValue =>
  "facts" in bullet
    ? { text: bullet.text, facts: bullet.facts }
    : { text: bullet.text };

/** Lower case, without accents: what a search compares. */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** The sections in the order a CV has them by default (`docs/regles-ats.md`). */
const sectionOrder: Section["kind"][] = [
  "experience",
  "skills",
  "education",
  "languages",
];

/** An element the review offers to add; `group` gathers the options of a long list. */
type Option = { id: string; label: string; group?: string };

/** What each section can still receive, by the names shown in its list. */
function optionsOf(pool: CvCatalog): Record<Section["kind"], Option[]> {
  return {
    experience: pool.experiences.map((item) => ({
      id: item.experienceId,
      label: `${item.title}, ${item.employer} (${period(item.start, item.end)})`,
    })),
    skills: pool.skills.map((skill) => ({
      id: skill.skillId,
      label: skill.label,
      group: skill.category,
    })),
    education: pool.education.map((item) => ({
      id: item.educationId,
      label: `${item.title}, ${item.school} (${item.year})`,
    })),
    languages: pool.languages.map((language) => ({
      id: language.skillId,
      label: language.level
        ? `${language.label} (${language.level})`
        : language.label,
    })),
  };
}

/** How the list of each section asks for an element. */
const addLabels: Record<Section["kind"], string> = {
  experience: "Ajouter une expérience",
  skills: "Ajouter une compétence",
  education: "Ajouter une formation",
  languages: "Ajouter une langue",
};

/** A section with one element, as the review starts it. */
function sectionWith(
  kind: Section["kind"],
  id: string,
  pool: CvCatalog,
): Section {
  switch (kind) {
    case "experience": {
      const item = pool.experiences.find((k) => k.experienceId === id);
      return {
        kind,
        items: [
          {
            id,
            title: item?.title ?? "",
            bullets: (item?.bullets ?? []).map(bulletValue),
          },
        ],
      };
    }
    case "skills":
      return { kind, skills: [id] };
    case "education":
      return { kind, items: [{ id }] };
    case "languages":
      return { kind, languages: [id] };
  }
}

/** The values sent back after a refused save: the edit's shape, loosely typed. */
const sectionsOf = (values: unknown): Section[] =>
  looseSectionsSchema.parse(
    values && typeof values === "object" && "sections" in values
      ? values.sections
      : [],
  );

const textOf = (values: unknown, key: string): string =>
  values && typeof values === "object" && key in values
    ? String(Reflect.get(values, key) ?? "")
    : "";

const bulletOf = (value: unknown): BulletValue => {
  if (!value || typeof value !== "object") return {};
  const text = "text" in value ? value.text : undefined;
  const facts = "facts" in value ? value.facts : undefined;
  return {
    ...(typeof text === "string" ? { text } : {}),
    ...(Array.isArray(facts)
      ? { facts: facts.filter((f) => typeof f === "string") }
      : {}),
  };
};

/** Whether an error is inside the block at that path: such a block opens. */
const errorInside = (errors: FieldErrors | undefined, path: string) =>
  Object.keys(errors ?? {}).some((key) => key.startsWith(`${path}.`));

/** The blocks of the review: a section, or an Experience. */
const sectionBlock = (kind: string) => `section:${kind}`;
const experienceBlock = (id: string) => `experience:${id}`;

function blocksOf(cv: GeneratedCv): string[] {
  return cv.sections.flatMap((section) => [
    sectionBlock(section.kind),
    ...(section.kind === "experience"
      ? section.items.map((item) => experienceBlock(item.experienceId))
      : []),
  ]);
}

/**
 * Which blocks are open. Kept above the form, which remounts its fields at each save:
 * what Alexandra opened stays open.
 */
const FoldContext = createContext<{
  open: ReadonlySet<string>;
  toggle: (block: string) => void;
  /** Opens blocks: what was just added shows its fields. */
  show: (...blocks: string[]) => void;
}>({ open: new Set(), toggle: () => {}, show: () => {} });

/**
 * A block that folds: a section, or an Experience. Its title opens or closes it; its
 * buttons (move, remove) sit on the same line. An error inside opens it.
 */
function Block({
  block,
  title,
  detail,
  controls,
  section = false,
  forceOpen = false,
  rowRef,
  children,
}: {
  /** Attaches the block to its list, for its moves to show. */
  rowRef?: (element: HTMLElement | null) => void;
  block: string;
  title: string;
  detail?: string;
  controls: ReactNode;
  section?: boolean;
  forceOpen?: boolean;
  children: ReactNode;
}) {
  const fold = useContext(FoldContext);
  const id = useId();
  const open = forceOpen || fold.open.has(block);
  return (
    <fieldset
      ref={rowRef}
      aria-labelledby={`${id}-title`}
      className={`m-0 min-w-0 ${
        section
          ? "space-y-4 border-0 border-t border-line-soft px-0 pt-4 pb-0"
          : "space-y-3 rounded-xl border-0 bg-surface p-3 shadow-[0_0_0_1px_var(--line)]"
      }`}
    >
      {/* The title takes the width; the buttons stay at the top right. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <button
          id={`${id}-title`}
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-content`}
          onClick={() => fold.toggle(block)}
          className="flex min-h-11 items-center gap-2 rounded-lg text-left hover:text-accent"
        >
          <ChevronRight
            aria-hidden="true"
            size={18}
            className={`shrink-0 transition-transform ${open ? "rotate-90" : ""}`}
          />
          <span className="min-w-0">
            <span
              className={`block ${section ? "text-lg font-semibold" : "font-semibold"}`}
            >
              {title}
            </span>
            {detail ? (
              <span className="block text-sm font-normal text-muted">
                {detail}
              </span>
            ) : null}
          </span>
        </button>
        {controls}
      </div>
      {/* Folded, its fields stay in the form: they are still sent. */}
      <div id={`${id}-content`} hidden={!open} className="space-y-4">
        {children}
      </div>
    </fieldset>
  );
}

/**
 * The review of a draft CV (ticket 06): every field on the left, the CV as it will be
 * on the right, updated as one types. Saved explicitly, like the Corpus.
 */
export function CvEditor({
  action,
  initial,
  saved,
  catalog,
  origins,
  photo,
  pdf,
}: {
  action: EntryAction;
  initial: CvEdit;
  /** The CV as saved: employers, dates, schools come from it. */
  saved: GeneratedCv;
  /** All the Corpus can put in a CV: what the review offers to add. */
  catalog: CvCatalog;
  origins: FactOrigins;
  /** The Profile's photo, if it can go in a CV (PNG or JPEG). */
  photo?: { src: string; alt: string };
  /** The saved CV as a PDF: its address changes at each save. */
  pdf: string;
}) {
  // Folded at first: the CV reads as a list of its sections.
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const blocks = blocksOf(saved);
  const toggle = (block: string) => {
    const next = new Set(open);
    if (!next.delete(block)) next.add(block);
    setOpen(next);
  };
  const show = (...shown: string[]) =>
    setOpen((current) => new Set([...current, ...shown]));
  return (
    <FoldContext value={{ open, toggle, show }}>
      <EntryForm
        action={action}
        initial={initial}
        label="Relecture du CV"
        languages={false}
        savedMessage="Enregistré."
        fields={(values, errors) => (
          <>
            <div className="min-w-0 space-y-6">
              <div className="flex flex-wrap gap-2">
                <RowButton
                  disabled={blocks.every((block) => open.has(block))}
                  onClick={() => setOpen(new Set(blocks))}
                >
                  Tout déplier
                </RowButton>
                <RowButton
                  disabled={open.size === 0}
                  onClick={() => setOpen(new Set())}
                >
                  Tout replier
                </RowButton>
              </div>
              <CvFields
                values={values}
                errors={errors}
                saved={saved}
                catalog={catalog}
                origins={origins}
                photoAvailable={photo !== undefined}
              />
            </div>
            <LivePreview
              saved={saved}
              catalog={catalog}
              pdf={pdf}
              {...(photo ? { photo } : {})}
            />
          </>
        )}
      />
    </FoldContext>
  );
}

function CvFields({
  values,
  errors,
  saved,
  catalog,
  origins,
  photoAvailable,
}: {
  values: unknown;
  errors?: FieldErrors;
  saved: GeneratedCv;
  catalog: CvCatalog;
  origins: FactOrigins;
  photoAvailable: boolean;
}) {
  const fold = useContext(FoldContext);
  const sections = useRows(sectionsOf(values));
  const pool = reviewPool(saved, catalog);
  const options = optionsOf(pool);
  // The sections the CV no longer has, and that the Corpus can fill again.
  const absent = sectionOrder.filter(
    (kind) =>
      options[kind].length > 0 &&
      !sections.rows.some((row) => row.value.kind === kind),
  );
  /** A section comes back at its usual place, with the element chosen. */
  const addSection = (kind: Section["kind"], id: string) => {
    const rank = sectionOrder.indexOf(kind);
    const after = sections.rows.findIndex(
      (row) => sectionOrder.indexOf(row.value.kind) > rank,
    );
    sections.insert(
      sectionWith(kind, id, pool),
      after === -1 ? sections.rows.length : after,
    );
    fold.show(sectionBlock(kind), experienceBlock(id));
  };
  const summary = bulletOf(
    values && typeof values === "object" && "summary" in values
      ? values.summary
      : undefined,
  );

  return (
    <>
      <TextField
        name="name"
        label="Nom du CV"
        hint="Privé : il n'apparaît jamais dans le CV."
        defaultValue={textOf(values, "name")}
        errors={errors}
        required
      />
      <TextField
        name="title"
        label="Intitulé visé"
        defaultValue={textOf(values, "title")}
        errors={errors}
        required
      />
      <div className="flex items-start gap-3">
        <input
          id="field-photo"
          type="checkbox"
          name="photo"
          value="on"
          defaultChecked={textOf(values, "photo") === "on"}
          disabled={!photoAvailable}
          aria-describedby="field-photo-hint"
          className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
        />
        <div className="space-y-0.5">
          <label htmlFor="field-photo" className="block font-medium">
            Ajouter la photo du Profil
          </label>
          <p id="field-photo-hint" className="text-sm text-muted">
            {photoAvailable
              ? "Désactivée par défaut : les ATS la déconseillent. Elle se place au-dessus du nom, dans le corps du CV."
              : "Indisponible : la photo du Profil doit être en PNG ou en JPEG."}
          </p>
        </div>
      </div>
      <BulletField
        name="summary"
        label="Profil"
        value={summary}
        errors={errors}
        origins={origins}
      />
      {sections.rows.map(({ key, value: section }, index) => (
        <Block
          key={key}
          rowRef={sections.rowRef(key)}
          block={sectionBlock(section.kind)}
          title={sectionTitles[section.kind]}
          detail={countOf(section)}
          section
          forceOpen={errorInside(errors, `sections.${index}`)}
          controls={
            <RowControls
              compact
              name="la section"
              index={index}
              count={sections.rows.length}
              onMove={sections.move}
              onRemove={() => sections.remove(key)}
            />
          }
        >
          <input
            type="hidden"
            name={`sections.${index}.kind`}
            value={section.kind}
          />
          <SectionFields
            name={`sections.${index}`}
            section={section}
            errors={errors}
            pool={pool}
            catalog={catalog}
            options={options[section.kind]}
            origins={origins}
          />
        </Block>
      ))}
      {absent.length > 0 ? (
        <fieldset className="m-0 min-w-0 space-y-3 border-0 border-t border-line-soft px-0 pt-4 pb-0">
          <legend className="text-lg font-semibold">Sections absentes</legend>
          <p className="text-sm text-muted">
            Ajoutez un élément du Corpus : sa section revient dans le CV, à sa
            place habituelle.
          </p>
          {absent.map((kind) => (
            <AddPicker
              key={kind}
              label={addLabels[kind]}
              options={options[kind]}
              search={kind === "skills"}
              onAdd={(id) => addSection(kind, id)}
            />
          ))}
        </fieldset>
      ) : null}
    </>
  );
}

/** What a folded section holds, as of the last save. */
function countOf(section: Section): string {
  const count =
    section.kind === "skills"
      ? section.skills.length
      : section.kind === "languages"
        ? section.languages.length
        : section.items.length;
  return count === 1 ? "1 élément" : `${count} éléments`;
}

function SectionFields({
  name,
  section,
  errors,
  pool,
  catalog,
  options,
  origins,
}: {
  name: string;
  section: Section;
  errors?: FieldErrors;
  /** The saved CV's elements, then all the Corpus offers besides. */
  pool: CvCatalog;
  catalog: CvCatalog;
  /** Every element this section can hold; those it has are not offered. */
  options: Option[];
  origins: FactOrigins;
}) {
  const fold = useContext(FoldContext);
  const picker = { label: addLabels[section.kind], options };
  switch (section.kind) {
    case "experience": {
      const known = (id: string) =>
        pool.experiences.find((k) => k.experienceId === id);
      // As the form holds it; one just added starts as the Corpus has it.
      const fieldsOf = (id: string) => {
        const item = section.items.find((other) => other.id === id);
        if (item) return item;
        const base = known(id);
        return {
          title: base?.title ?? "",
          bullets: (base?.bullets ?? []).map(bulletValue),
        };
      };
      return (
        <IdRows
          name={`${name}.items`}
          ids={section.items.map((item) => item.id)}
          rowName="l'expérience"
          errors={errors}
          picker={{
            ...picker,
            // Before the first Experience older than it.
            place: (ids, id) => {
              const added = known(id);
              if (!added) return ids.length;
              const index = ids.findIndex((other) => {
                const item = known(other);
                return item !== undefined && byRecency(added, item) < 0;
              });
              return index === -1 ? ids.length : index;
            },
            onAdded: (id) => fold.show(experienceBlock(id)),
          }}
          label={(id) => known(id)?.employer ?? id}
          block={(id) => {
            const base = known(id);
            return {
              block: experienceBlock(id),
              title: base
                ? `${fieldsOf(id).title || base.title} · ${base.employer}`
                : id,
              detail: base
                ? `${base.location} · ${period(base.start, base.end)}`
                : "",
            };
          }}
          render={(id, path) => {
            const item = fieldsOf(id);
            return (
              <ExperienceFields
                name={path}
                title={item.title}
                bullets={item.bullets}
                corpusBullets={(
                  catalog.experiences.find((k) => k.experienceId === id)
                    ?.bullets ?? []
                ).map(bulletValue)}
                errors={errors}
                origins={origins}
              />
            );
          }}
          idField={(path, id) => (
            <input type="hidden" name={`${path}.id`} value={id} />
          )}
        />
      );
    }
    case "education": {
      const known = (id: string) =>
        pool.education.find((k) => k.educationId === id);
      return (
        <IdRows
          name={`${name}.items`}
          ids={section.items.map((item) => item.id)}
          rowName="la formation"
          picker={{
            ...picker,
            // Before the first Formation older than it.
            place: (ids, id) => {
              const year = known(id)?.year;
              if (year === undefined) return ids.length;
              const index = ids.findIndex(
                (other) => (known(other)?.year ?? year) < year,
              );
              return index === -1 ? ids.length : index;
            },
          }}
          label={(id) => {
            const item = known(id);
            return item ? `${item.title} · ${item.school} · ${item.year}` : id;
          }}
          idField={(path, id) => (
            <input type="hidden" name={`${path}.id`} value={id} />
          )}
        />
      );
    }
    case "skills":
      return (
        <IdRows
          name={`${name}.skills`}
          ids={section.skills}
          rowName="la compétence"
          picker={{ ...picker, search: true }}
          label={(id) => pool.skills.find((k) => k.skillId === id)?.label ?? id}
          idField={(path, id) => <input type="hidden" name={path} value={id} />}
        />
      );
    case "languages":
      return (
        <IdRows
          name={`${name}.languages`}
          ids={section.languages}
          rowName="la langue"
          picker={picker}
          label={(id) => options.find((k) => k.id === id)?.label ?? id}
          idField={(path, id) => <input type="hidden" name={path} value={id} />}
        />
      );
  }
}

/**
 * Elements of a section, by identifier: kept, reordered, removed, or added from the
 * Corpus. Their facts stay those of the Corpus; an Experience also has its title and
 * its bullets.
 */
function IdRows({
  name,
  ids,
  rowName,
  label,
  idField,
  block,
  render,
  errors,
  picker,
}: {
  name: string;
  ids: string[];
  rowName: string;
  label: (id: string) => string;
  idField: (path: string, id: string) => ReactNode;
  /** The list that adds an element of the Corpus the section does not have. */
  picker: {
    label: string;
    options: Option[];
    search?: boolean;
    /** Where the element goes among those shown; at the end without it. */
    place?: (ids: string[], id: string) => number;
    onAdded?: (id: string) => void;
  };
  /** Elements with fields fold, like an Experience. */
  block?: (id: string) => { block: string; title: string; detail: string };
  render?: (id: string, path: string) => ReactNode;
  errors?: FieldErrors;
}) {
  const rows = useRows(ids);
  const held = rows.rows.map((row) => row.value);
  const add = (
    <AddPicker
      label={picker.label}
      options={picker.options.filter((option) => !held.includes(option.id))}
      search={picker.search ?? false}
      onAdd={(id) => {
        rows.insert(id, picker.place?.(held, id) ?? held.length);
        picker.onAdded?.(id);
      }}
    />
  );
  if (rows.rows.length === 0) {
    return (
      <>
        <p className="text-muted">Plus rien : la section disparaîtra.</p>
        {add}
      </>
    );
  }
  return (
    <>
      <ul className="m-0 list-none space-y-3 p-0">
        {rows.rows.map(({ key, value: id }, index) => {
          const path = `${name}.${index}`;
          const controls = (
            <RowControls
              compact
              name={rowName}
              index={index}
              count={rows.rows.length}
              onMove={rows.move}
              onRemove={() => rows.remove(key)}
            />
          );
          const folding = block?.(id);
          return (
            <li key={key} ref={rows.rowRef(key)} className="rounded-xl">
              {folding && render ? (
                <Block
                  {...folding}
                  forceOpen={errorInside(errors, path)}
                  controls={controls}
                >
                  {idField(path, id)}
                  {render(id, path)}
                </Block>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface p-3 shadow-[0_0_0_1px_var(--line)]">
                  {idField(path, id)}
                  <p className="m-0 font-medium text-ink">{label(id)}</p>
                  {controls}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {add}
    </>
  );
}

/**
 * The list of what a section can still receive, and its button: nothing is added by
 * merely moving in the list (keyboard, screen readers). A long list is searched, and
 * grouped. Its fields have no name: they are not part of the CV, nor of its changes.
 */
function AddPicker({
  label,
  options,
  search = false,
  onAdd,
}: {
  label: string;
  options: Option[];
  search?: boolean;
  onAdd: (id: string) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState("");
  const [added, setAdded] = useState("");
  const shown = options.filter(
    (option) =>
      query.trim() === "" ||
      fold(`${option.label} ${option.group ?? ""}`).includes(fold(query)),
  );
  // The option chosen, while it is still offered; else the first.
  const selected = shown.find((option) => option.id === choice) ?? shown[0];
  const groups = [...new Set(shown.map((option) => option.group ?? ""))];
  const add = () => {
    if (!selected) return;
    onAdd(selected.id);
    setAdded(`Ajouté : ${selected.label}.`);
    setChoice("");
  };
  const fieldClass =
    "block min-h-11 w-full rounded-lg bg-surface px-3 text-ink shadow-[0_0_0_1px_var(--line)]";
  return (
    <div className="space-y-2">
      {options.length > 0 ? (
        <div className="space-y-2 rounded-xl bg-neutral p-3">
          {search ? (
            <div className="space-y-1">
              <label htmlFor={`${id}-search`} className="block font-medium">
                Rechercher dans le Corpus
              </label>
              <input
                id={`${id}-search`}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                // Enter adds the first match, and never sends the form.
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  add();
                }}
                className={fieldClass}
              />
            </div>
          ) : null}
          <div className="space-y-1">
            <label htmlFor={`${id}-choice`} className="block font-medium">
              {label}
            </label>
            <div className="flex flex-wrap gap-2">
              <select
                id={`${id}-choice`}
                value={selected?.id ?? ""}
                onChange={(event) => setChoice(event.target.value)}
                disabled={shown.length === 0}
                className={`${fieldClass} min-w-0 flex-1 basis-56`}
              >
                {shown.length === 0 ? (
                  <option value="">Aucun résultat</option>
                ) : null}
                {groups.map((group) => {
                  const inGroup = shown
                    .filter((option) => (option.group ?? "") === group)
                    .map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ));
                  return group === "" ? (
                    inGroup
                  ) : (
                    <optgroup key={group} label={group}>
                      {inGroup}
                    </optgroup>
                  );
                })}
              </select>
              <RowButton disabled={!selected} onClick={add}>
                Ajouter
              </RowButton>
            </div>
          </div>
        </div>
      ) : null}
      <output className="sr-only block">{added}</output>
    </div>
  );
}

function ExperienceFields({
  name,
  title,
  bullets: initialBullets,
  corpusBullets,
  errors,
  origins,
}: {
  name: string;
  title: string;
  bullets: BulletValue[];
  /** Its missions and achievements as the Corpus has them, each citing its Fait. */
  corpusBullets: BulletValue[];
  errors?: FieldErrors;
  origins: FactOrigins;
}) {
  const bullets = useRows(initialBullets);
  // Those of the Corpus no bullet cites yet.
  const cited = new Set(bullets.rows.flatMap((row) => row.value.facts ?? []));
  const missing = corpusBullets.filter(
    (bullet) => !(bullet.facts ?? []).some((fact) => cited.has(fact)),
  );
  return (
    <div className="space-y-4">
      <TextField
        name={`${name}.title`}
        label="Intitulé du poste"
        defaultValue={title}
        errors={errors}
        required
      />
      <fieldset className="space-y-3">
        <legend className="font-semibold">Puces</legend>
        {bullets.rows.map(({ key, value }, index) => (
          <div
            key={key}
            ref={bullets.rowRef(key)}
            className="rounded-lg border-l-2 border-line pl-3"
          >
            <BulletField
              name={`${name}.bullets.${index}`}
              label={`Puce ${index + 1}`}
              value={value}
              errors={errors}
              origins={origins}
              controls={
                <RowControls
                  compact
                  name="la puce"
                  index={index}
                  count={bullets.rows.length}
                  onMove={bullets.move}
                  onRemove={() => bullets.remove(key)}
                />
              }
            />
          </div>
        ))}
        {bullets.rows.length === 0 ? (
          <p className="text-sm text-muted">
            Sans puces, l'Expérience est mentionnée : intitulé, employeur, lieu
            et dates.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <RowButton onClick={() => bullets.add({})}>
            Ajouter une puce
          </RowButton>
          {missing.length > 0 ? (
            <RowButton onClick={() => bullets.addAll(missing)}>
              Reprendre les missions du Corpus
            </RowButton>
          ) : null}
        </div>
      </fieldset>
    </div>
  );
}

/**
 * A bullet: its text, and where it comes from. Selected (focused), it shows its Faits,
 * with a link to their element of the Corpus; screen readers hear them as its
 * description. Without Faits, it was added by hand, and says so.
 */
function BulletField({
  name,
  label,
  value,
  errors,
  origins,
  controls,
}: {
  name: string;
  label: string;
  value: BulletValue;
  errors?: FieldErrors;
  origins: FactOrigins;
  /** Move and remove, on the line of its label. */
  controls?: ReactNode;
}) {
  const id = useId();
  const facts = value.facts ?? [];
  const error = errors?.[`${name}.text`];
  const describedBy = [`${id}-origin`, error ? `${id}-error` : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="group/bullet space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={`${id}-text`}
          className="flex flex-wrap items-center gap-2 font-medium"
        >
          {label}
          {facts.length === 0 ? (
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
              ajoutée à la main
            </span>
          ) : null}
        </label>
        {controls}
      </div>
      <textarea
        id={`${id}-text`}
        name={`${name}.text`}
        // As tall as its text, where the browser can (`field-sizing`).
        rows={3}
        defaultValue={value.text ?? ""}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="field-sizing-content block min-h-20 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)] aria-[invalid=true]:shadow-[0_0_0_2px_var(--error)]"
      />
      {facts.map((fact, index) => (
        <input
          key={fact}
          type="hidden"
          name={`${name}.facts.${index}`}
          value={fact}
        />
      ))}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error">
          {error}
        </p>
      ) : null}
      <div
        id={`${id}-origin`}
        className="hidden space-y-1 rounded-lg bg-neutral px-3 py-2 text-sm group-focus-within/bullet:block"
      >
        {facts.length === 0 ? (
          <p className="m-0 text-muted">
            Ajoutée à la main : elle ne vient d'aucun Fait du Corpus.
          </p>
        ) : (
          <>
            <p className="m-0 font-semibold text-ink">Origine</p>
            <ul className="m-0 list-none space-y-2 p-0">
              {facts.map((fact) => {
                const origin = origins[fact];
                return (
                  <li key={fact} className="space-y-0.5">
                    <p className="m-0 text-ink">« {origin?.text ?? fact} »</p>
                    {origin ? (
                      <a
                        href={origin.href}
                        className="font-medium text-accent underline"
                      >
                        {origin.element}
                      </a>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

type PreviewView = "live" | "pdf";
const previewViews: { view: PreviewView; label: string }[] = [
  { view: "live", label: "Aperçu en direct" },
  { view: "pdf", label: "PDF enregistré" },
];

const wideQuery = "(min-width: 80rem)";
const subscribeWide = (onChange: () => void) => {
  const query = window.matchMedia(wideQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** Whether the screen is wide enough for the preview's own column (`xl`). */
const useWide = () =>
  useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(wideQuery).matches,
    () => false,
  );

/**
 * The CV as it will be, rebuilt from the form at each change. While a field is invalid
 * (an empty bullet…), it keeps showing the last valid state. On a wide screen it goes
 * to the page's right column, for itself alone; below, it follows the fields.
 */
function LivePreview({
  saved,
  catalog,
  pdf,
  photo,
}: {
  saved: GeneratedCv;
  catalog: CvCatalog;
  pdf: string;
  photo?: { src: string; alt: string };
}) {
  const [view, setView] = useState<PreviewView>("live");
  const anchor = useRef<HTMLSpanElement>(null);
  const [cv, setCv] = useState(saved);
  const [slot, setSlot] = useState<Element | null>(null);
  const wide = useWide();

  useEffect(() => {
    setSlot(
      anchor.current
        ?.closest(`[${cvPageAttribute}]`)
        ?.querySelector(`[${previewSlotAttribute}]`) ?? null,
    );
    const form = anchor.current?.closest("form");
    if (!form) return;
    const update = () => {
      const edit = cvEditSchema.safeParse(formToObject(new FormData(form)));
      if (edit.success) setCv(applyEdit(saved, edit.data, catalog));
    };
    update();
    // Typing, and rows added, moved or removed.
    const observer = new MutationObserver(update);
    observer.observe(form, { subtree: true, childList: true });
    form.addEventListener("input", update);
    form.addEventListener("reset", update);
    return () => {
      observer.disconnect();
      form.removeEventListener("input", update);
      form.removeEventListener("reset", update);
    };
  }, [saved, catalog]);

  const preview = (
    <aside aria-label="Aperçu du CV" className="min-w-0 space-y-3">
      {/* As one types, or the PDF itself as saved. */}
      <fieldset className="m-0 inline-flex rounded-lg border-0 bg-neutral p-1">
        <legend className="sr-only">Aperçu</legend>
        {previewViews.map(({ view: choice, label }) => (
          <button
            key={choice}
            type="button"
            aria-pressed={view === choice}
            onClick={() => setView(choice)}
            className="min-h-9 rounded-md px-3 font-medium text-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgba(11,27,51,0.12)]"
          >
            {label}
          </button>
        ))}
      </fieldset>
      {view === "live" ? (
        <CvDocument content={cv} {...(photo ? { photo } : {})} />
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted">
            Le PDF tel qu'il se télécharge : il se met à jour à
            l'enregistrement.{" "}
            <a
              href={pdf}
              target="_blank"
              rel="noopener"
              className="font-medium text-accent underline"
            >
              L'ouvrir dans un onglet
            </a>
          </p>
          <iframe
            key={pdf}
            src={pdf}
            title="PDF du CV, version enregistrée"
            className="h-[calc(100dvh-16rem)] min-h-96 w-full rounded-xl bg-surface shadow-[0_0_0_1px_var(--line)]"
          />
        </div>
      )}
    </aside>
  );
  return (
    <>
      {/* Where the form is, for the preview shown elsewhere. */}
      <span ref={anchor} hidden />
      {wide && slot ? createPortal(preview, slot) : preview}
    </>
  );
}
