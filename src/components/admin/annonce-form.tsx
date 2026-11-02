"use client";

import Link from "next/link";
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
    deadline: "",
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
 * (job, company, date, keywords) checked and corrected before generating a CV for it
 * or, in `save` mode, before saving it alone, to be dealt with (ADR 0009).
 * `unavailable`: why no analysis or generation is possible, said at once.
 */
export function AnnonceForm({
  plateformes,
  unavailable,
  mode = "generate",
}: {
  plateformes: Pick<Plateforme, "name" | "domains">[];
  unavailable?: string;
  mode?: "generate" | "save";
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
            {mode === "save"
              ? "Vérifiez ce qui a été relevé dans l'Annonce : le rapport de ses CV portera sur ces mots-clés."
              : "Vérifiez ce qui a été relevé dans l'Annonce : le rapport du CV portera sur ces mots-clés."}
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
            name="deadline"
            label="Date limite (facultatif)"
            hint="Le dernier jour pour répondre, quand l'offre le dit."
            type="date"
            defaultValue={values.deadline}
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
      {state.known ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl bg-accent-soft p-4 text-ink"
        >
          <p className="m-0">
            Cette offre est déjà enregistrée, avec le même lien&nbsp;:{" "}
            <Link href={`/admin/annonces/${state.known.id}`}>
              {state.known.label}
            </Link>
            . Le CV sera écrit pour elle&nbsp;: gardez-la telle qu'elle est, ou
            reportez-y vos corrections (son texte, archivé, ne change pas).
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              name="intent"
              value="generate-known"
              disabled={pending}
              className={secondary}
            >
              Générer avec l'Annonce enregistrée
            </button>
            <button
              type="submit"
              name="intent"
              value="generate-known-corrected"
              disabled={pending}
              className={secondary}
            >
              Corriger l'Annonce enregistrée et générer
            </button>
          </div>
        </div>
      ) : null}
      {state.similar ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl bg-accent-soft p-4 text-ink"
        >
          <p className="m-0">
            Une Annonce du même poste dans la même entreprise, sur la même
            Plateforme, est déjà enregistrée&nbsp;:{" "}
            <Link href={`/admin/annonces/${state.similar.id}`}>
              {state.similar.label}
            </Link>
            . Est-ce bien une autre offre&nbsp;?
          </p>
          <button
            type="submit"
            name="intent"
            value={mode === "save" ? "save-anyway" : "generate-anyway"}
            disabled={pending}
            className={secondary}
          >
            {mode === "save" ? "Enregistrer quand même" : "Générer quand même"}
          </button>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        {review ? (
          <>
            {mode === "save" ? (
              <button
                type="submit"
                name="intent"
                value="save"
                disabled={pending}
                className={primary}
              >
                {pending ? "Enregistrement…" : "Enregistrer l'Annonce"}
              </button>
            ) : (
              <button
                type="submit"
                name="intent"
                value="generate"
                disabled={pending}
                className={primary}
              >
                {pending ? "Génération…" : "Générer le CV"}
              </button>
            )}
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
