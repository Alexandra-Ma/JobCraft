"use client";

import { useActionState } from "react";
import { type FormState, initialFormState, valueAt } from "@/admin/form";
import { saveProfile } from "@/admin/profile-contact-actions";
import type { Corpus } from "@/corpus/schema";
import { FormFooter, LocalizedField, TextField } from "./fields";

export function ProfileForm({ initial }: { initial: Corpus["profile"] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveProfile,
    initialFormState,
  );
  const values = state.values ?? initial;
  const text = (path: string) => valueAt(values, path);
  const localized = (path: string) => ({
    fr: text(`${path}.fr`),
    en: text(`${path}.en`),
  });

  return (
    <form
      action={action}
      // Les erreurs viennent du serveur, en français, à côté du champ fautif.
      noValidate
      aria-labelledby="profil"
      className="space-y-6"
    >
      <h2 id="profil" className="text-2xl font-semibold">
        Profil
      </h2>
      {/* Remonté à chaque envoi : les champs reprennent la saisie envoyée. */}
      <div key={state.submission} className="space-y-6">
        <TextField
          name="name"
          label="Nom"
          defaultValue={text("name")}
          errors={state.errors}
          required
        />
        <LocalizedField
          name="title"
          label="Titre"
          values={localized("title")}
          errors={state.errors}
        />
        <TextField
          name="location"
          label="Localisation"
          defaultValue={text("location")}
          errors={state.errors}
          required
        />
        <LocalizedField
          name="tagline"
          label="Accroche (bannière du Portfolio)"
          values={localized("tagline")}
          errors={state.errors}
        />
        <LocalizedField
          name="summary"
          label="Résumé"
          values={localized("summary")}
          errors={state.errors}
          multiline
        />
        <TextField
          name="photo.src"
          label="Photo"
          hint="Chemin de l'image sous /public, par exemple /images/profile/alex.png."
          defaultValue={text("photo.src")}
          errors={state.errors}
          required
        />
        <LocalizedField
          name="photo.alt"
          label="Texte alternatif de la photo"
          values={localized("photo.alt")}
          errors={state.errors}
        />
      </div>
      <FormFooter pending={pending} saved={state.saved} errors={state.errors} />
    </form>
  );
}
