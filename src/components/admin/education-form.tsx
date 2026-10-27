"use client";

import { type FieldErrors, valueAt } from "@/admin/form";
import { type EntryAction, EntryForm } from "./entry-form";
import { IdField, LocalizedField, TextField, VisibilityField } from "./fields";
import { ImageField, imageValues } from "./image-field";
import { useSuggestedId } from "./rows";

export function EducationForm({
  action,
  initial,
  creating,
}: {
  action: EntryAction;
  initial: unknown;
  creating: boolean;
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Formation"
      fields={(values, errors) => (
        <EducationFields values={values} errors={errors} creating={creating} />
      )}
    />
  );
}

function EducationFields({
  values,
  errors,
  creating,
}: {
  values: unknown;
  errors?: FieldErrors;
  creating: boolean;
}) {
  const { id, edit, suggest } = useSuggestedId(valueAt(values, "id"));
  const text = (path: string) => valueAt(values, path);
  const localized = (path: string) => ({
    fr: text(`${path}.fr`),
    en: text(`${path}.en`),
  });

  return (
    <>
      <LocalizedField
        name="title"
        label="Diplôme"
        values={localized("title")}
        errors={errors}
        onFrenchInput={creating ? suggest : undefined}
      />
      <IdField creating={creating} value={id} onChange={edit} errors={errors} />
      <VisibilityField defaultValue={text("visibility")} errors={errors} />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          name="school.name"
          label="École"
          defaultValue={text("school.name")}
          errors={errors}
          required
        />
        <TextField
          name="school.location"
          label="Lieu"
          defaultValue={text("school.location")}
          errors={errors}
          required
        />
        <TextField
          name="year"
          label="Année"
          defaultValue={text("year")}
          errors={errors}
          inputMode="numeric"
          required
        />
      </div>
      <ImageField
        name="school.logo"
        label="Logo de l'école"
        values={imageValues(text, "school.logo")}
        errors={errors}
        optional
      />
    </>
  );
}
