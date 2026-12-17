"use client";

import Link from "next/link";
import { useState } from "react";
import { valueAt } from "@/admin/form";
import { type Plateforme, plateformeOf } from "@/generator/plateforme";
import { type EntryAction, EntryForm } from "./entry-form";
import { TextField } from "./fields";
import { PlateformeField } from "./plateforme-field";

export type AnnonceEditValues = {
  title: string;
  company: string;
  url: string;
  plateforme: string;
  postedAt: string;
  deadline: string;
  text: string;
};

/** What can be corrected of a saved Annonce, its text included (ADR 0015). */
export function AnnonceEditForm({
  action,
  initial,
  plateformes,
  textRequired,
}: {
  action: EntryAction;
  initial: AnnonceEditValues;
  /** Not for an Annonce imported from a CSV, which may stay without a text. */
  textRequired: boolean;
  plateformes: Pick<Plateforme, "name" | "domains">[];
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Annonce"
      languages={false}
      savedMessage="Enregistré."
      fields={(values, errors) => (
        <>
          <TextField
            name="title"
            label="Poste"
            defaultValue={valueAt(values, "title")}
            errors={errors}
            required
          />
          <TextField
            name="company"
            label="Entreprise (facultatif)"
            defaultValue={valueAt(values, "company")}
            errors={errors}
          />
          <LinkAndPlateforme
            url={valueAt(values, "url")}
            plateforme={valueAt(values, "plateforme")}
            plateformes={plateformes}
            {...(errors ? { errors } : {})}
          />
          <TextField
            name="postedAt"
            label="Date de publication (facultatif)"
            hint="Sans date, celle de l'ajout fait foi."
            type="date"
            defaultValue={valueAt(values, "postedAt")}
            errors={errors}
          />
          <TextField
            name="deadline"
            label="Date limite (facultatif)"
            hint="Le dernier jour pour répondre, quand l'offre le dit."
            type="date"
            defaultValue={valueAt(values, "deadline")}
            errors={errors}
          />
          <TextField
            name="text"
            label={
              textRequired
                ? "Texte de l'Annonce"
                : "Texte de l'Annonce (facultatif)"
            }
            hint={
              textRequired
                ? "Collez ici l'offre entière quand ce n'est qu'un extrait : le nouveau texte remplace l'ancien."
                : "Importée d'un CSV, elle n'a pas de texte. Collez-le ici pour pouvoir générer un CV."
            }
            defaultValue={valueAt(values, "text")}
            errors={errors}
            multiline
            rows={16}
            required={textRequired}
          />
        </>
      )}
    />
  );
}

/** The link of the offer, and its Plateforme, preselected by the link until chosen. */
function LinkAndPlateforme({
  url,
  plateforme: initial,
  plateformes,
  errors,
}: {
  url: string;
  plateforme: string;
  plateformes: Pick<Plateforme, "name" | "domains">[];
  errors?: Record<string, string>;
}) {
  const [plateforme, setPlateforme] = useState(initial);
  const [chosen, setChosen] = useState(
    initial !== "" && initial !== plateformeOf(plateformes, url)?.name,
  );
  const secondary =
    "inline-flex min-h-9 items-center rounded-md bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";
  return (
    <>
      <div className="flex w-full gap-2">
        <div className="w-full">
          <TextField
            name="url"
            label="Lien de l'offre (facultatif)"
            type="url"
            defaultValue={url}
            errors={errors}
            onInput={(link) => {
              if (!chosen) {
                setPlateforme(plateformeOf(plateformes, link)?.name ?? "");
              }
            }}
            button={
              url ? (
                <Link href={url} className={secondary} target="_blank">
                  Voir
                </Link>
              ) : null
            }
          />
        </div>
      </div>

      <PlateformeField
        names={plateformes.map((known) => known.name)}
        value={plateforme}
        onChange={(name) => {
          setPlateforme(name);
          setChosen(name.trim() !== "");
        }}
        {...(errors?.plateforme ? { error: errors.plateforme } : {})}
      />
    </>
  );
}
