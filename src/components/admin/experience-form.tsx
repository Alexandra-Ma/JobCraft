"use client";

import { type FieldErrors, valueAt } from "@/admin/form";
import { domainLabels } from "@/admin/labels";
import { experienceDomains } from "@/corpus/schema";
import { type EntryAction, EntryForm } from "./entry-form";
import {
  IdField,
  LocalizedField,
  SelectField,
  TextField,
  VisibilityField,
} from "./fields";
import { Section, TextList, useSuggestedId } from "./rows";

export type SkillChoice = { id: string; label: string };

export function ExperienceForm({
  action,
  initial,
  creating,
  skills,
}: {
  action: EntryAction;
  initial: unknown;
  creating: boolean;
  skills: SkillChoice[];
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Expérience"
      fields={(values, errors) => (
        <ExperienceFields
          values={values}
          errors={errors}
          creating={creating}
          skills={skills}
        />
      )}
    />
  );
}

function ExperienceFields({
  values,
  errors,
  creating,
  skills,
}: {
  values: unknown;
  errors?: FieldErrors;
  creating: boolean;
  skills: SkillChoice[];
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
  const selected = list("skills") as string[];

  return (
    <>
      <LocalizedField
        name="title"
        label="Intitulé du poste"
        values={localized("title")}
        errors={errors}
        onFrenchInput={creating ? suggest : undefined}
      />
      <IdField creating={creating} value={id} onChange={edit} errors={errors} />
      <VisibilityField defaultValue={text("visibility")} errors={errors} />
      <TextList
        name="titleVariants"
        legend="Variantes d'intitulé"
        hint="D'autres intitulés justes pour ce poste, que le générateur de CV pourra reprendre."
        rowName="la variante"
        rowLabel="Variante"
        addLabel="Ajouter une variante"
        initial={list("titleVariants")}
        errors={errors}
        localized
        privateField
      />
      <Section title="Employeur et période">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="employer.name"
            label="Employeur"
            defaultValue={text("employer.name")}
            errors={errors}
            required
          />
          <TextField
            name="employer.location"
            label="Lieu"
            defaultValue={text("employer.location")}
            errors={errors}
            required
          />
          <TextField
            name="period.start"
            label="Début (AAAA-MM)"
            defaultValue={text("period.start")}
            errors={errors}
            inputMode="numeric"
            required
          />
          <TextField
            name="period.end"
            label="Fin (AAAA-MM)"
            hint="Vide : le poste est en cours."
            defaultValue={text("period.end")}
            errors={errors}
            inputMode="numeric"
          />
        </div>
        <SelectField
          name="domain"
          label="Domaine"
          defaultValue={text("domain") || "tech"}
          errors={errors}
          options={experienceDomains.map((domain) => ({
            value: domain,
            label: domainLabels[domain],
          }))}
        />
        <TextField
          name="employer.icon.src"
          label="Icône de l'employeur (facultatif)"
          hint="Chemin de l'image sous /public, par exemple /images/employers/elloha.png."
          defaultValue={text("employer.icon.src")}
          errors={errors}
        />
        <LocalizedField
          name="employer.icon.alt"
          label="Texte alternatif de l'icône"
          values={localized("employer.icon.alt")}
          errors={errors}
          optional
        />
      </Section>
      <Section title="Le poste">
        <LocalizedField
          name="context"
          label="Contexte, en une phrase"
          values={localized("context")}
          errors={errors}
          optional
        />
        <TextList
          name="missions"
          legend="Missions"
          rowName="la mission"
          rowLabel="Mission"
          addLabel="Ajouter une mission"
          initial={list("missions")}
          errors={errors}
          localized
        />
        <TextList
          name="achievements"
          legend="Réalisations chiffrées"
          hint="Des résultats mesurables, pour les CV générés."
          rowName="la réalisation"
          rowLabel="Réalisation"
          addLabel="Ajouter une réalisation"
          initial={list("achievements")}
          errors={errors}
          localized
          privateField
        />
      </Section>
      <fieldset className="space-y-3">
        <legend className="font-semibold">Compétences mises en œuvre</legend>
        {errors?.skills ? (
          <p className="text-sm text-error">{errors.skills}</p>
        ) : null}
        <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3">
          {skills.map((skill, index) => {
            const position = selected.indexOf(skill.id);
            // L'ordre des Compétences déjà choisies est gardé ; les nouvelles suivent.
            const slot = position >= 0 ? position : selected.length + index;
            return (
              <label
                key={skill.id}
                className="flex min-h-11 items-center gap-2"
              >
                <input
                  type="checkbox"
                  name={`skills.${slot}`}
                  value={skill.id}
                  defaultChecked={position >= 0}
                  className="size-4"
                />
                {skill.label}
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
