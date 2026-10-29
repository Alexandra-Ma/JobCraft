"use client";

import { valueAt } from "@/admin/form";
import { saveProfile } from "@/admin/profile-contact-actions";
import type { Corpus } from "@/corpus/schema";
import { EntryForm } from "./entry-form";
import { LocalizedField, TextField } from "./fields";
import { ImageField, imageValues } from "./image-field";

export function ProfileForm({ initial }: { initial: Corpus["profile"] }) {
  return (
    <EntryForm
      action={saveProfile}
      initial={initial}
      label="Profil"
      heading
      fields={(values, errors) => {
        const text = (path: string) => valueAt(values, path);
        const localized = (path: string) => ({
          fr: text(`${path}.fr`),
          en: text(`${path}.en`),
        });
        return (
          <>
            <TextField
              name="name"
              label="Nom"
              defaultValue={text("name")}
              errors={errors}
              required
            />
            <LocalizedField
              name="title"
              label="Titre"
              values={localized("title")}
              errors={errors}
            />
            <TextField
              name="location"
              label="Localisation"
              defaultValue={text("location")}
              errors={errors}
              required
            />
            <LocalizedField
              name="tagline"
              label="Accroche (bannière du Portfolio)"
              values={localized("tagline")}
              errors={errors}
            />
            <LocalizedField
              name="summary"
              label="Résumé"
              values={localized("summary")}
              errors={errors}
              multiline
            />
            <ImageField
              name="photo"
              label="Photo"
              values={imageValues(text, "photo")}
              errors={errors}
            />
          </>
        );
      }}
    />
  );
}
