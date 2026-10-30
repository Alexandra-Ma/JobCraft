"use client";

import { type FieldErrors, valueAt } from "@/admin/form";
import { TextField } from "./fields";
import { RowButton, RowControls, useRows } from "./rows";

type Link = { id?: string; label?: string; url?: string };

/** The Contact's fields, in the Profile and Contact form (`contact.…`). */
export function ContactFields({
  values,
  errors,
}: {
  values: unknown;
  errors?: FieldErrors;
}) {
  const { rows, add, remove, move, rowRef } = useRows(
    (values as { contact?: { links?: Link[] } }).contact?.links ?? [],
  );

  return (
    <div className="space-y-6">
      <TextField
        name="contact.email"
        type="email"
        label="Adresse e-mail"
        defaultValue={valueAt(values, "contact.email")}
        errors={errors}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          name="contact.phone"
          type="tel"
          label="Téléphone"
          defaultValue={valueAt(values, "contact.phone")}
          errors={errors}
          privateField
        />
        <TextField
          name="contact.address"
          label="Adresse postale"
          defaultValue={valueAt(values, "contact.address")}
          errors={errors}
          privateField
        />
      </div>
      <fieldset className="space-y-4">
        <legend className="font-semibold">Liens</legend>
        {rows.map(({ key, value: link }, index) => (
          <fieldset
            key={key}
            ref={rowRef(key)}
            className="space-y-3 rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]"
          >
            <legend className="sr-only">Lien {index + 1}</legend>
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_2fr]">
              <TextField
                name={`contact.links.${index}.id`}
                label="Identifiant"
                defaultValue={link.id ?? ""}
                errors={errors}
                required
              />
              <TextField
                name={`contact.links.${index}.label`}
                label="Libellé"
                defaultValue={link.label ?? ""}
                errors={errors}
                required
              />
              <TextField
                name={`contact.links.${index}.url`}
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
