"use client";

import { type FieldErrors, valueAt } from "@/admin/form";
import { LocalizedField, TextField } from "./fields";
import { ImageField, imageValues } from "./image-field";

/** The Profile's fields, in the Profile and Contact form (`profile.…`). */
export function ProfileFields({
  values,
  errors,
}: {
  values: unknown;
  errors?: FieldErrors;
}) {
  const text = (path: string) => valueAt(values, `profile.${path}`);
  const localized = (path: string) => ({
    fr: text(`${path}.fr`),
    en: text(`${path}.en`),
  });
  return (
    <>
      <TextField
        name="profile.name"
        label="Nom"
        defaultValue={text("name")}
        errors={errors}
        required
      />
      <LocalizedField
        name="profile.title"
        label="Titre"
        values={localized("title")}
        errors={errors}
      />
      <TextField
        name="profile.location"
        label="Localisation"
        defaultValue={text("location")}
        errors={errors}
        required
      />
      <LocalizedField
        name="profile.tagline"
        label="Accroche (bannière du Portfolio)"
        values={localized("tagline")}
        errors={errors}
      />
      <LocalizedField
        name="profile.summary"
        label="Résumé"
        values={localized("summary")}
        errors={errors}
        multiline
      />
      <ImageField
        name="profile.photo"
        label="Photo"
        values={imageValues(text, "photo")}
        errors={errors}
      />
    </>
  );
}
