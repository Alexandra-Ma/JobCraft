import { annonceStore, deadStatuses } from "@/corpus/annonce-store";
import {
  type CandidatureRow,
  candidatureStore,
} from "@/corpus/candidature-store";
import type { CvRow } from "@/corpus/cv-store";
import { annoncesPath, newCandidaturePath } from "./sections";

/**
 * Where a Candidature with this CV is created (ticket 06), or the one that already
 * answers its Annonce: a CV written for an Annonce answers it (from the Annonce's
 * page, the CV chosen); a CV written for a Cible starts a Candidature spontanée,
 * with its company and job; any other CV (a copy, a CV importé, or one whose Annonce
 * is no longer alive) lets the type be chosen.
 */
export function candidatureStartFor(
  cv: Pick<CvRow, "id" | "annonceId" | "source">,
): { href: string } | { existing: CandidatureRow } {
  if (cv.annonceId !== undefined) {
    const annonce = annonceStore().get(cv.annonceId);
    const existing =
      annonce?.candidatureId === undefined
        ? undefined
        : candidatureStore().get(annonce.candidatureId);
    if (existing) return { existing };
    if (annonce && !deadStatuses.includes(annonce.status)) {
      return { href: `${annoncesPath}/${annonce.id}?cv=${cv.id}` };
    }
  }
  return {
    href:
      cv.source?.kind === "cible"
        ? `${newCandidaturePath}?cv=${cv.id}&type=spontanee`
        : `${newCandidaturePath}?cv=${cv.id}`,
  };
}
