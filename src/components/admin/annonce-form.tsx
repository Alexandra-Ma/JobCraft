"use client";

import { useActionState, useState } from "react";
import { type AnnonceFormState, annonceFormAction } from "@/admin/cv-actions";
import { type Plateforme, plateformeOf } from "@/generator/plateforme";
import { TextField } from "./fields";
import { PlateformeField } from "./plateforme-field";
import { fieldsInError, useSubmissionToast } from "./toaster";

const initial: AnnonceFormState = {
  step: "paste",
  values: {
    text: "",
    url: "",
    plateforme: "",
    extraction: "pasted",
    title: "",
    company: "",
    postedAt: "",
    keywords: "",
  },
};

const readFrom: Record<AnnonceFormState["values"]["extraction"], string> = {
  pasted: "",
  "json-ld": "Lue sur la page de l'offre, avec ses données structurées.",
  "page-text":
    "Lue sur la page de l'offre : vérifiez que le texte est complet.",
};

const primary =
  "min-h-11 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";
const secondary =
  "min-h-11 rounded-full px-5 font-semibold text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60";

/**
 * An Annonce, in two steps: its text pasted (or its link), then what was detected
 * (job, company, date, keywords) checked and corrected before generating.
 * `unavailable`: why no generation is possible, said at once.
 */
export function AnnonceForm({
  plateformes,
  unavailable,
}: {
  plateformes: Pick<Plateforme, "name" | "domains">[];
  unavailable?: string;
}) {
  const [state, action, pending] = useActionState(annonceFormAction, initial);
  const { values, errors } = state;
  // The Plateforme follows the link of the offer until Alexandra chooses one herself.
  const [plateforme, setPlateforme] = useState(values.plateforme);
  const [chosen, setChosen] = useState(false);
  const [shown, setShown] = useState(state);
  if (shown !== state) {
    setShown(state);
    setPlateforme(state.values.plateforme);
    // Preselected by the link: still follows it.
    setChosen(
      state.values.plateforme !== "" &&
        state.values.plateforme !==
          plateformeOf(plateformes, state.values.url)?.name,
    );
  }
  // A refused step is told by a toast; a field's error stays beside it.
  useSubmissionToast(
    state,
    errors
      ? { kind: "error", message: errors[""] ?? fieldsInError }
      : undefined,
  );
  const review = state.step === "review";

  return (
    <form action={action} noValidate aria-label="Annonce" className="space-y-6">
      {review ? (
        <>
          <p className="text-muted">
            Vérifiez ce qui a été relevé dans l'Annonce : le rapport du CV
            portera sur ces mots-clés.
          </p>
          <TextField
            name="title"
            label="Poste"
            defaultValue={values.title}
            errors={errors}
            required
          />
          <TextField
            name="company"
            label="Entreprise (facultatif)"
            defaultValue={values.company}
            errors={errors}
          />
          <TextField
            name="url"
            label="Lien de l'offre (facultatif)"
            type="url"
            defaultValue={values.url}
            errors={errors}
            onInput={(link) => {
              if (!chosen)
                setPlateforme(plateformeOf(plateformes, link)?.name ?? "");
            }}
          />
          <PlateformeField
            names={plateformes.map((known) => known.name)}
            value={plateforme}
            onChange={(name) => {
              setPlateforme(name);
              setChosen(name.trim() !== "");
            }}
            {...(errors?.plateforme ? { error: errors.plateforme } : {})}
          />
          <TextField
            name="postedAt"
            label="Date de publication (facultatif)"
            hint="Sans date, celle d'aujourd'hui fait foi."
            type="date"
            defaultValue={values.postedAt}
            errors={errors}
          />
          <TextField
            name="keywords"
            label="Mots-clés"
            hint="Un par ligne, ou séparés par des virgules."
            defaultValue={values.keywords}
            errors={errors}
            multiline
            rows={6}
          />
          <TextField
            name="text"
            label="Texte de l'Annonce"
            {...(readFrom[values.extraction]
              ? { hint: readFrom[values.extraction] }
              : {})}
            defaultValue={values.text}
            errors={errors}
            multiline
            rows={10}
            required
          />
        </>
      ) : (
        <>
          <TextField
            name="text"
            label="Texte de l'Annonce"
            hint="Copiez tout le texte de l'offre : il est conservé tel quel."
            defaultValue={values.text}
            errors={errors}
            multiline
            rows={10}
          />
          <TextField
            name="url"
            label="Ou son lien"
            hint="La page est lue si elle le permet ; sinon, collez le texte."
            type="url"
            defaultValue={values.url}
            errors={errors}
          />
        </>
      )}
      <div className="flex flex-wrap items-center gap-4">
        {review ? (
          <>
            <button
              type="submit"
              name="intent"
              value="generate"
              disabled={pending}
              className={primary}
            >
              {pending ? "Génération…" : "Générer le CV"}
            </button>
            <button
              type="submit"
              name="intent"
              value="restart"
              disabled={pending}
              className={secondary}
            >
              Recommencer
            </button>
          </>
        ) : (
          <button
            type="submit"
            name="intent"
            value="analyze"
            disabled={pending}
            className={primary}
          >
            {pending ? "Analyse…" : "Analyser l'Annonce"}
          </button>
        )}
        {/* Not an outcome: why nothing can be generated now, said at once. */}
        <output className={unavailable ? "text-error" : "text-muted"}>
          {unavailable ??
            (pending
              ? review
                ? "Rédaction du CV à partir du Corpus…"
                : "Lecture de l'Annonce…"
              : "")}
        </output>
      </div>
    </form>
  );
}
