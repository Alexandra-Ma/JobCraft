"use client";

import { valueAt } from "@/admin/form";
import { type EntryAction, EntryForm } from "./entry-form";
import { TextField } from "./fields";

/** The Réglages of the Backoffice (ticket 09), saved explicitly like the rest. */
export function SettingsForm({
  action,
  initial,
}: {
  action: EntryAction;
  initial: { relanceThreshold: string };
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Réglages"
      languages={false}
      savedMessage="Réglages enregistrés."
      fields={(values, errors) => (
        <TextField
          name="relanceThreshold"
          label="Seuil de relance, en jours"
          hint="Une Candidature envoyée ou relancée, sans nouvelle depuis ce nombre de jours, est à relancer. De 1 à 60 jours ; 7 par défaut."
          defaultValue={valueAt(values, "relanceThreshold")}
          errors={errors}
          inputMode="numeric"
          required
        />
      )}
    />
  );
}

/**
 * « Lettres » of the Réglages: what holds for every Lettre de motivation and Message
 * d'accompagnement, Alexandra's voice set once. Each field says how to use it.
 */
export function LetterSettingsForm({
  action,
  initial,
}: {
  action: EntryAction;
  initial: {
    writingInstructions: string;
    modelLetter1: string;
    modelLetter2: string;
  };
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Lettres"
      languages={false}
      savedMessage="Réglages des lettres enregistrés : ils valent pour les prochaines rédactions."
      fields={(values, errors) => (
        <>
          <TextField
            name="writingInstructions"
            label="Consignes de rédaction"
            hint="Écrivez ici vos préférences de forme, en phrases simples : le ton, le vouvoiement, les formules que vous ne voulez pas lire, votre signature. Elles s'ajoutent aux règles de l'app (rien n'est inventé, une page au plus) sans pouvoir les contredire. 2 500 caractères au plus."
            placeholder="Ex. : Ton direct et chaleureux, sans jargon. Toujours vouvoyer. Jamais « Je me permets de », « dynamique », « passionnée ». Phrases courtes. Finir par « Bien cordialement » puis mon prénom et mon nom."
            defaultValue={valueAt(values, "writingInstructions")}
            errors={errors}
            multiline
            rows={6}
          />
          <div className="space-y-3">
            <h3 className="font-semibold">Lettres modèles</h3>
            <p className="text-sm text-muted">
              Collez une ou deux lettres que vous avez écrites vous-même et dont
              vous aimez le style. Elles servent de modèle pour votre voix
              (rythme, vocabulaire, façon de conclure), jamais pour leur contenu
              : rien de ce qu'elles racontent n'est repris. Sans modèle, les
              lettres seront correctes mais ressembleront à celles de tout le
              monde.
            </p>
            <TextField
              name="modelLetter1"
              label="Lettre modèle 1"
              placeholder="Collez ici le texte d'une lettre que vous avez écrite, du « Madame, Monsieur » à la signature."
              defaultValue={valueAt(values, "modelLetter1")}
              errors={errors}
              multiline
              rows={6}
            />
            <TextField
              name="modelLetter2"
              label="Lettre modèle 2 (facultative)"
              placeholder="Une seconde lettre, si possible pour un autre type de poste ou d'entreprise."
              defaultValue={valueAt(values, "modelLetter2")}
              errors={errors}
              multiline
              rows={4}
            />
            <p className="text-sm text-muted">
              3 000 caractères par lettre. Elles sont envoyées au fournisseur du
              modèle avec le Corpus à chaque rédaction.
            </p>
          </div>
        </>
      )}
    />
  );
}
