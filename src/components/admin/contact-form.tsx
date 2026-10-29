"use client";

import { type FieldErrors, valueAt } from "@/admin/form";
import { saveContact } from "@/admin/profile-contact-actions";
import type { Corpus } from "@/corpus/schema";
import { EntryForm } from "./entry-form";
import { TextField } from "./fields";
import { RowButton, RowControls, useRows } from "./rows";

type Link = { id?: string; label?: string; url?: string };

export function ContactForm({ initial }: { initial: Corpus["contact"] }) {
  return (
    <EntryForm
      action={saveContact}
      initial={initial}
      label="Contact"
      heading
      fields={(values, errors) => (
        <ContactFields values={values} errors={errors} />
      )}
    />
  );
}

function ContactFields({
  values,
  errors,
}: {
  values: unknown;
  errors?: FieldErrors;
}) {
  const { rows, add, remove, move } = useRows(
    (values as { links?: Link[] }).links ?? [],
  );

  return (
    <div className="space-y-6">
      <TextField
        name="email"
        type="email"
        label="Adresse e-mail"
        defaultValue={valueAt(values, "email")}
        errors={errors}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="phone"
          type="tel"
          label="Téléphone"
          defaultValue={valueAt(values, "phone")}
          errors={errors}
          privateField
        />
        <TextField
          name="address"
          label="Adresse postale"
          defaultValue={valueAt(values, "address")}
          errors={errors}
          privateField
        />
      </div>
      <fieldset className="space-y-4">
        <legend className="font-semibold">Liens</legend>
        {rows.map(({ key, value: link }, index) => (
          <fieldset
            key={key}
            className="space-y-3 rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]"
          >
            <legend className="sr-only">Lien {index + 1}</legend>
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_2fr]">
              <TextField
                name={`links.${index}.id`}
                label="Identifiant"
                defaultValue={link.id ?? ""}
                errors={errors}
                required
              />
              <TextField
                name={`links.${index}.label`}
                label="Libellé"
                defaultValue={link.label ?? ""}
                errors={errors}
                required
              />
              <TextField
                name={`links.${index}.url`}
                type="url"
                label="Adresse (https)"
                defaultValue={link.url ?? ""}
                errors={errors}
                required
              />
            </div>
            <RowControls
              name="le lien"
              index={index}
              count={rows.length}
              onMove={move}
              onRemove={() => remove(key)}
            />
          </fieldset>
        ))}
        <RowButton onClick={() => add({})}>Ajouter un lien</RowButton>
      </fieldset>
    </div>
  );
}
