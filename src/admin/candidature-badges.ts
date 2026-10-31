import type { CandidatureType } from "@/corpus/candidature-store";

/**
 * The type of a Candidature on its card, short: a filter of the Liste and of the
 * Kanban, shared by the address (`?badge=`).
 */
export const typeBadges: Record<CandidatureType, string> = {
  annonce: "Annonce",
  spontanee: "spontanée",
  transmission: "Transmission",
};
