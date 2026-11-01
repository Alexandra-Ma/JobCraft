import type { AnnonceStatus } from "@/corpus/annonce-store";
import type { CandidatureStatus } from "@/corpus/candidature-store";

/** The colors of a status badge (design A, 2026-11-01): a ground and its ink. */
export type Tone =
  | "neutral"
  | "accent"
  | "warning"
  | "violet"
  | "danger"
  | "success"
  | "muted";

export const toneClasses: Record<Tone, string> = {
  neutral: "bg-tone-neutral text-tone-neutral-ink",
  accent: "bg-accent-soft text-accent",
  warning: "bg-tone-warning text-tone-warning-ink",
  violet: "bg-tone-violet text-tone-violet-ink",
  danger: "bg-tone-danger text-tone-danger-ink",
  success: "bg-tone-success text-tone-success-ink",
  muted: "bg-tone-neutral text-muted",
};

/** As in design A: to send grey, sent blue, relaunched orange, interview violet… */
export const candidatureStatusTones: Record<CandidatureStatus, Tone> = {
  "a-envoyer": "neutral",
  envoyee: "accent",
  relancee: "warning",
  entretien: "violet",
  refusee: "danger",
  offre: "success",
  abandonnee: "muted",
};

/** The Annonces, in the same colors: to deal with is the live one, kept is won. */
export const annonceStatusTones: Record<AnnonceStatus, Tone> = {
  "a-traiter": "accent",
  retenue: "success",
  ecartee: "neutral",
  "non-retenue": "danger",
  expiree: "muted",
};

/** The tone of a badge « à relancer »: the warning of the follow-up. */
export const toRelanceTone: Tone = "warning";
