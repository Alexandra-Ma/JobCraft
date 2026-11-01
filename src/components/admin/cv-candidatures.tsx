import { Plus, Send } from "lucide-react";
import Link from "next/link";
import { freezeAndApplyAction } from "@/admin/candidature-actions";
import { candidatureStartFor } from "@/admin/candidature-start";
import { candidaturesPath } from "@/admin/sections";
import { candidatureStatusTones } from "@/admin/status-tones";
import {
  candidatureLabel,
  candidatureStatusLabels,
  candidatureStore,
  candidatureTypeLabels,
} from "@/corpus/candidature-store";
import type { CvRow } from "@/corpus/cv-store";
import { FreezeForm } from "./cv-steps";
import { LinkCard } from "./link-card";

/**
 * The Candidatures of a CV (ticket 06): those it goes with, and how to start one —
 * « Créer une Candidature avec ce CV » once frozen or imported, « Figer et créer la
 * Candidature » from a draft once written. A CV written for an Annonce that already has
 * its Candidature leads to it instead.
 */
export function CvCandidatures({ cv }: { cv: CvRow }) {
  const ready =
    cv.status === "frozen" ||
    (cv.generation === "done" && cv.content !== undefined);
  if (!ready) return null;
  const used = candidatureStore().withCv(cv.id);
  const start = candidatureStartFor(cv);
  const existing =
    "existing" in start && !used.some((row) => row.id === start.existing.id)
      ? start.existing
      : undefined;

  return (
    <section aria-labelledby="candidatures-du-cv" className="space-y-3">
      <h2 id="candidatures-du-cv" className="text-lg font-semibold">
        Candidatures
      </h2>
      {used.length > 0 || existing ? (
        <ul className="m-0 list-none space-y-2 p-0">
          {[...used, ...(existing ? [existing] : [])].map((row) => (
            <li key={row.id}>
              <LinkCard
                href={`${candidaturesPath}/${row.id}`}
                icon={Send}
                title={candidatureLabel(row)}
                detail={
                  row.id === existing?.id
                    ? "La Candidature de son Annonce, avec un autre CV"
                    : candidatureTypeLabels[row.type]
                }
                badge={candidatureStatusLabels[row.status]}
                tone={candidatureStatusTones[row.status]}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Ce CV n'a pas encore servi.</p>
      )}
      {"href" in start ? (
        cv.status === "frozen" ? (
          <Link
            href={start.href}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
          >
            <Plus aria-hidden="true" size={16} />
            Créer une Candidature avec ce CV
          </Link>
        ) : (
          <FreezeForm action={freezeAndApplyAction.bind(null, cv.id)} apply />
        )
      ) : null}
    </section>
  );
}
