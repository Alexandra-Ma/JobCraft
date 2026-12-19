"use client";

import { useState } from "react";
import { type FieldErrors, valueAt } from "@/admin/form";
import { linkKindLabels, statusLabels } from "@/admin/labels";
import type { SkillChoices } from "@/admin/skill-choices";
import { projectStatuses } from "@/corpus/schema";
import { type EntryAction, EntryForm } from "./entry-form";
import {
  IdField,
  LocalizedField,
  SelectField,
  TextField,
  VisibilityField,
} from "./fields";
import { ImageField, imageValues } from "./image-field";
import {
  RowButton,
  RowControls,
  Section,
  useRows,
  useSuggestedId,
} from "./rows";
import { SkillPicker } from "./skill-picker";

export type SettingChoice = { id: string; label: string };

export function ProjectForm({
  action,
  initial,
  creating,
  skills,
  experiences,
}: {
  action: EntryAction;
  initial: unknown;
  creating: boolean;
  skills: SkillChoices;
  experiences: SettingChoice[];
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Projet"
      fields={(values, errors) => (
        <ProjectFields
          values={values}
          errors={errors}
          creating={creating}
          skills={skills}
          experiences={experiences}
        />
      )}
    />
  );
}

const cardClass =
  "space-y-3 rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]";

function ProjectFields({
  values,
  errors,
  creating,
  skills,
  experiences,
}: {
  values: unknown;
  errors?: FieldErrors;
  creating: boolean;
  skills: SkillChoices;
  experiences: SettingChoice[];
}) {
  const { id, edit, suggest } = useSuggestedId(valueAt(values, "id"));
  const text = (path: string) => valueAt(values, path);
  const localized = (path: string) => ({
    fr: text(`${path}.fr`),
    en: text(`${path}.en`),
  });
  const list = (path: string) =>
    ((values as Record<string, unknown> | undefined)?.[path] as unknown[]) ??
    [];
  const [setting, setSetting] = useState(text("setting.experience"));
  const challenges = useRows(list("challenges"));
  const screenshots = useRows(list("screenshots"));
  const links = useRows(list("links"));
  const checked = (path: string) => text(path) === "true";

  return (
    <>
      <LocalizedField
        name="title"
        label="Titre"
        values={localized("title")}
        errors={errors}
        onFrenchInput={creating ? suggest : undefined}
      />
      <IdField creating={creating} value={id} onChange={edit} errors={errors} />
      <VisibilityField defaultValue={text("visibility")} errors={errors} />
      <LocalizedField
        name="tagline"
        label="Accroche : ce que le Projet change pour ses utilisateurs"
        values={localized("tagline")}
        errors={errors}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          name="status"
          label="Statut"
          defaultValue={text("status") || "in-progress"}
          errors={errors}
          options={projectStatuses.map((status) => ({
            value: status,
            label: statusLabels[status],
          }))}
        />
        <TextField
          name="period.start"
          label="Début (AAAA-MM, facultatif)"
          defaultValue={text("period.start")}
          errors={errors}
          inputMode="numeric"
        />
        <TextField
          name="period.end"
          label="Fin (AAAA-MM, facultatif)"
          defaultValue={text("period.end")}
          errors={errors}
          inputMode="numeric"
        />
      </div>
      <div className="space-y-2">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="featured"
            value="true"
            defaultChecked={checked("featured")}
            className="size-4"
          />
          Projet phare, mis en avant sur la page « À propos » du Portfolio
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            name="draft"
            value="true"
            defaultChecked={checked("draft")}
            className="size-4"
          />
          Contenu provisoire : publié, avec un badge qui le signale
        </label>
      </div>

      <Section title="Rôle et cadre">
        <LocalizedField
          name="role"
          label="Rôle, en quelques mots"
          values={localized("role")}
          errors={errors}
        />
        <LocalizedField
          name="team"
          label="Équipe"
          values={localized("team")}
          errors={errors}
          optional
        />
        <div className="space-y-1">
          <label htmlFor="field-setting" className="block font-medium">
            Cadre
          </label>
          <select
            id="field-setting"
            name="setting.experience"
            // Uncontrolled: with `value`, React marks no option as the default one
            // when it renders in the browser, and the saved choice would count as an
            // unsaved change (`initialSnapshot`).
            defaultValue={setting}
            onChange={(event) => setSetting(event.currentTarget.value)}
            className="block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)]"
          >
            <option value="">
              Un cadre libre (bénévolat, projet personnel…)
            </option>
            {experiences.map((experience) => (
              <option key={experience.id} value={experience.id}>
                {experience.label}
              </option>
            ))}
          </select>
          {errors?.setting ? (
            <p className="text-sm text-error">{errors.setting}</p>
          ) : null}
        </div>
        {setting === "" ? (
          <LocalizedField
            name="setting.label"
            label="Cadre libre"
            values={localized("setting.label")}
            errors={errors}
          />
        ) : null}
      </Section>

      <Section title="L'étude de cas">
        <LocalizedField
          name="context"
          label="Contexte"
          values={localized("context")}
          errors={errors}
          multiline
        />
        <LocalizedField
          name="contribution"
          label="Contribution"
          values={localized("contribution")}
          errors={errors}
          multiline
        />
        <fieldset className="space-y-3">
          <legend className="font-semibold">Défis</legend>
          {challenges.rows.map(({ key, value }, index) => (
            <div key={key} ref={challenges.rowRef(key)} className={cardClass}>
              <LocalizedField
                name={`challenges.${index}.title`}
                label={`Défi ${index + 1} : titre`}
                values={{
                  fr: valueAt(value, "title.fr"),
                  en: valueAt(value, "title.en"),
                }}
                errors={errors}
              />
              <LocalizedField
                name={`challenges.${index}.body`}
                label={`Défi ${index + 1} : récit`}
                values={{
                  fr: valueAt(value, "body.fr"),
                  en: valueAt(value, "body.en"),
                }}
                errors={errors}
                multiline
              />
              <RowControls
                name="le défi"
                index={index}
                count={challenges.rows.length}
                onMove={challenges.move}
                onRemove={() => challenges.remove(key)}
              />
            </div>
          ))}
          <RowButton onClick={() => challenges.add({})}>
            Ajouter un défi
          </RowButton>
        </fieldset>
        <LocalizedField
          name="result"
          label="Résultat"
          values={localized("result")}
          errors={errors}
          multiline
        />
      </Section>

      <SkillPicker
        skills={skills}
        selected={list("skills") as string[]}
        values={values}
        errors={errors}
      />

      <fieldset className="space-y-3">
        <legend className="font-semibold">Captures d'écran</legend>
        {screenshots.rows.map(({ key, value }, index) => (
          <div key={key} ref={screenshots.rowRef(key)} className="space-y-3">
            <ImageField
              name={`screenshots.${index}`}
              label={`Capture ${index + 1}`}
              values={imageValues((path) => valueAt(value, path), "")}
              errors={errors}
            />
            <RowControls
              name="la capture"
              index={index}
              count={screenshots.rows.length}
              onMove={screenshots.move}
              onRemove={() => screenshots.remove(key)}
            />
          </div>
        ))}
        <RowButton onClick={() => screenshots.add({})}>
          Ajouter une capture
        </RowButton>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="font-semibold">Liens</legend>
        {links.rows.map(({ key, value }, index) => (
          <fieldset key={key} ref={links.rowRef(key)} className={cardClass}>
            <legend className="sr-only">Lien {index + 1}</legend>
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_2fr]">
              <SelectField
                name={`links.${index}.kind`}
                label="Type"
                defaultValue={valueAt(value, "kind") || "site"}
                errors={errors}
                options={Object.entries(linkKindLabels).map(
                  ([kind, label]) => ({
                    value: kind,
                    label,
                  }),
                )}
              />
              <TextField
                name={`links.${index}.label`}
                label="Libellé"
                defaultValue={valueAt(value, "label")}
                errors={errors}
                required
              />
              <TextField
                name={`links.${index}.url`}
                type="url"
                label="Adresse (https)"
                defaultValue={valueAt(value, "url")}
                errors={errors}
                required
              />
            </div>
            <RowControls
              name="le lien"
              index={index}
              count={links.rows.length}
              onMove={links.move}
              onRemove={() => links.remove(key)}
            />
          </fieldset>
        ))}
        <RowButton onClick={() => links.add({})}>Ajouter un lien</RowButton>
      </fieldset>
    </>
  );
}
