import type { CandidatureStatus } from "@/corpus/candidature-store";

/** The CV of a Candidature, as far as its next step goes: a CV without a file is not ready. */
export type CvReadiness = "ready" | "none" | "writing" | "failed";

/** What a button of the card does: a status, a Relance, or a CV to write. */
export type StepAction =
  | { kind: "status"; status: CandidatureStatus; label: string }
  | { kind: "relance"; label: string }
  | { kind: "generate"; label: string };

/**
 * The « Prochaine étape » of a Candidature: its title, its one full button (none when
 * there is nothing to do), the buttons beside it and the answers it may have got.
 */
export type NextStep = {
  title: string;
  /** Without news for the threshold or more: the card says so. */
  followUp: boolean;
  primary?: StepAction;
  secondary: StepAction[];
  answers: StepAction[];
};

const send: StepAction = {
  kind: "status",
  status: "envoyee",
  label: "Marquer envoyée",
};

const refused: StepAction = {
  kind: "status",
  status: "refusee",
  label: "Refusée",
};

/** The next step of a Candidature, from where it stands. */
export function nextStep({
  status,
  cv,
  canGenerate,
  toFollowUp,
}: {
  status: CandidatureStatus;
  cv: CvReadiness;
  /** A CV can be written for it: it answers an Annonce that has its text. */
  canGenerate: boolean;
  toFollowUp: boolean;
}): NextStep {
  const step = { followUp: false, secondary: [], answers: [] };
  switch (status) {
    case "a-envoyer":
      if (cv === "writing") {
        return {
          ...step,
          title: "CV en cours de rédaction",
          secondary: [send],
        };
      }
      return cv !== "ready" && canGenerate
        ? {
            ...step,
            title: "Envoyer la Candidature",
            primary: { kind: "generate", label: "Générer un CV" },
            secondary: [send],
          }
        : { ...step, title: "Envoyer la Candidature", primary: send };
    case "envoyee":
    case "relancee":
      return {
        ...step,
        title: toFollowUp ? "À relancer" : "En attente d'une réponse",
        followUp: toFollowUp,
        primary: { kind: "relance", label: "Relancer" },
        answers: [
          { kind: "status", status: "entretien", label: "Entretien" },
          { kind: "status", status: "offre", label: "Offre" },
          refused,
        ],
      };
    case "entretien":
      return {
        ...step,
        title: "Entretien en cours",
        primary: { kind: "status", status: "offre", label: "Offre reçue" },
        secondary: [refused],
      };
    case "refusee":
    case "offre":
    case "abandonnee":
      return { ...step, title: "Candidature close" };
  }
}
