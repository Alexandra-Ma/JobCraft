import { candidatureLabel, candidatureStore } from "@/corpus/candidature-store";
import { candidaturesPath } from "./sections";
import type { Usage } from "./usages";

/**
 * What keeps a CV from being deleted: the Candidatures it was sent with, or is ready
 * for. Apart from `usages.ts`, which the browser reads too: this one reads the database.
 */
export function cvUsagesOf(cvId: number): Usage[] {
  return candidatureStore()
    .withCv(cvId)
    .map((candidature) => ({
      label: `Candidature : ${candidatureLabel(candidature)}`,
      href: `${candidaturesPath}/${candidature.id}`,
    }));
}
