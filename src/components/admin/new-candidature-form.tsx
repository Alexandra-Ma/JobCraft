"use client";

import { Newspaper, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { createDirectCandidatureAction } from "@/admin/candidature-actions";
import { CandidatureForm, type CvChoice } from "./candidature-form";
import { LinkCard } from "./link-card";

const kinds = [
  { kind: "annonce", label: "Annonce" },
  { kind: "spontanee", label: "Spontanée" },
  { kind: "transmission", label: "Transmission" },
] as const;

export type CandidatureKind = (typeof kinds)[number]["kind"];

/** An Annonce that can still be answered: to be dealt with, or set aside. */
export type AnnonceChoice = {
  id: number;
  title: string;
  detail: string;
  badge: string;
};

/**
 * A new Candidature (ticket 06), by its type, as « Nouveau CV » does: an answer to an
 * Annonce is created from the Annonce's page (chosen here, or added first); a
 * Candidature spontanée or a Transmission is typed here.
 */
export function NewCandidatureForm({
  annonces,
  cvs,
  today,
  initial,
}: {
  annonces: AnnonceChoice[];
  cvs: CvChoice[];
  today: string;
  initial: {
    kind: CandidatureKind;
    cvId?: number;
    status?: "a-envoyer" | "envoyee";
    recipient?: string;
    title?: string;
  };
}) {
  const [kind, setKind] = useState<CandidatureKind>(initial.kind);
  return (
    <div className="space-y-6">
      <fieldset className="mx-0 flex w-fit max-w-full rounded-lg border-0 bg-neutral p-1">
        <legend className="sr-only">Type de Candidature</legend>
        {kinds.map((choice) => (
          <button
            key={choice.kind}
            type="button"
            aria-pressed={kind === choice.kind}
            onClick={() => setKind(choice.kind)}
            className="min-h-9 whitespace-nowrap rounded-md px-2.5 font-medium text-muted sm:px-3 aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgba(11,27,51,0.12)]"
          >
            {choice.label}
          </button>
        ))}
      </fieldset>
      {kind === "annonce" ? (
        <section aria-labelledby="annonces-a-repondre" className="space-y-3">
          <h2 id="annonces-a-repondre" className="text-lg font-semibold">
            Répondre à une Annonce
          </h2>
          <p className="text-muted">
            La Candidature se crée depuis la page de l'Annonce : choisissez-la,
            ou ajoutez celle que vous venez de repérer.
          </p>
          {annonces.length > 0 ? (
            <ul className="m-0 list-none space-y-2 p-0">
              {annonces.map((annonce) => (
                <li key={annonce.id}>
                  <LinkCard
                    href={`/admin/annonces/${annonce.id}`}
                    icon={Newspaper}
                    title={annonce.title}
                    detail={annonce.detail}
                    badge={annonce.badge}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Aucune Annonce n'attend de réponse.</p>
          )}
          <Link
            href="/admin/annonces/nouvelle"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
          >
            <Plus aria-hidden="true" size={16} />
            Ajouter une Annonce
          </Link>
        </section>
      ) : (
        <CandidatureForm
          // A new form for each type: what was typed for one is not sent as the other.
          key={kind}
          action={createDirectCandidatureAction}
          cvs={{ ofAnnonce: [], others: cvs }}
          today={today}
          initial={{
            ...(initial.cvId === undefined ? {} : { cvId: initial.cvId }),
            ...(initial.status ? { status: initial.status } : {}),
          }}
          direct={{
            type: kind,
            ...(initial.recipient ? { recipient: initial.recipient } : {}),
            ...(initial.title ? { title: initial.title } : {}),
          }}
        />
      )}
    </div>
  );
}
