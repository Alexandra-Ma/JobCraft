"use client";

import { useActionState, useState } from "react";
import { type FormState, initialFormState, valueAt } from "@/admin/form";
import { saveContact } from "@/admin/profile-contact-actions";
import type { Corpus } from "@/corpus/schema";
import { FormFooter, TextField } from "./fields";

type Link = { id?: string; label?: string; url?: string };

export function ContactForm({ initial }: { initial: Corpus["contact"] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    saveContact,
    initialFormState,
  );
  const values = state.values ?? initial;

  return (
    <form
      action={action}
      // Les erreurs viennent du serveur, en français, à côté du champ fautif.
      noValidate
      aria-labelledby="contact"
      className="space-y-6"
    >
      <h2 id="contact" className="text-2xl font-semibold">
        Contact
      </h2>
      {/* Remonté à chaque envoi : les champs reprennent la saisie envoyée. */}
      <ContactFields
        key={state.submission}
        values={values}
        errors={state.errors}
      />
      <FormFooter pending={pending} saved={state.saved} errors={state.errors} />
    </form>
  );
}

function ContactFields({
  values,
  errors,
}: {
  values: unknown;
  errors: FormState["errors"];
}) {
  const initialLinks = (values as { links?: Link[] }).links ?? [];
  // Chaque ligne garde une clé stable : ses champs suivent quand on la déplace.
  const [links, setLinks] = useState(() =>
    initialLinks.map((link, index) => ({ key: index, link })),
  );
  const [nextKey, setNextKey] = useState(initialLinks.length);

  const move = (from: number, to: number) =>
    setLinks((current) => {
      const next = [...current];
      const [row] = next.splice(from, 1);
      if (row) next.splice(to, 0, row);
      return next;
    });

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
        {links.map(({ key, link }, index) => (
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
            <div className="flex flex-wrap gap-2">
              <RowButton
                label={`Monter le lien ${index + 1}`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                Monter
              </RowButton>
              <RowButton
                label={`Descendre le lien ${index + 1}`}
                disabled={index === links.length - 1}
                onClick={() => move(index, index + 1)}
              >
                Descendre
              </RowButton>
              <RowButton
                label={`Supprimer le lien ${index + 1}`}
                onClick={() =>
                  setLinks((current) =>
                    current.filter((row) => row.key !== key),
                  )
                }
              >
                Supprimer
              </RowButton>
            </div>
          </fieldset>
        ))}
        <RowButton
          onClick={() => {
            setLinks((current) => [...current, { key: nextKey, link: {} }]);
            setNextKey(nextKey + 1);
          }}
        >
          Ajouter un lien
        </RowButton>
      </fieldset>
    </div>
  );
}

function RowButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: string;
  label?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 rounded-full bg-surface px-4 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-50"
    >
      {children}
    </button>
  );
}
