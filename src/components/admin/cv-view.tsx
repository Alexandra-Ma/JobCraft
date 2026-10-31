import Link from "next/link";
import type { ReactNode } from "react";
import type { FactOrigins } from "@/admin/fact-origins";
import { annoncesPath } from "@/admin/sections";
import type { CvRow } from "@/corpus/cv-store";
import { aimOf, type CvSource, type Report } from "@/generator/cv";
import { CvDocument } from "./cv-document";
import { GenerationProgress } from "./generation-progress";

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * The Annonce or the Cible the CV was written for; the Annonce can be read again, and
 * opened on its own page (`annonceId`).
 */
function SourceView({
  source,
  addedAt,
  annonceId,
}: {
  source: CvSource;
  addedAt: string;
  annonceId?: number;
}) {
  const aim = aimOf(source);
  const annonce = source.kind === "annonce" ? source.annonce : undefined;
  return (
    <section aria-labelledby="source" className="space-y-2">
      <h2 id="source" className="text-lg font-semibold">
        {annonce ? "Annonce" : "Cible"}
      </h2>
      <p>
        {annonceId === undefined ? (
          <>
            {aim.title}
            {aim.company ? ` · ${aim.company}` : ""}
          </>
        ) : (
          <Link
            href={`${annoncesPath}/${annonceId}`}
            className="font-medium text-accent underline"
          >
            {aim.title}
            {aim.company ? ` · ${aim.company}` : ""}
          </Link>
        )}
      </p>
      {annonce ? (
        <p className="text-muted">
          {annonce.postedAt
            ? `Publiée le ${longDay.format(new Date(annonce.postedAt))}`
            : `Ajoutée le ${longDay.format(new Date(addedAt))}`}
          {annonce.plateforme ? ` sur ${annonce.plateforme}` : ""}
          {annonce.url ? (
            <>
              {" · "}
              <a
                href={annonce.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-accent underline"
              >
                l'offre en ligne
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {aim.keywords.length > 0 ? (
        <p className="text-muted">Mots-clés : {aim.keywords.join(", ")}</p>
      ) : null}
      {annonce ? (
        <details className="rounded-lg bg-neutral px-4 py-3">
          <summary className="cursor-pointer font-medium">
            Texte de l'Annonce
          </summary>
          <p className="mt-3 whitespace-pre-line">{annonce.text}</p>
        </details>
      ) : null}
    </section>
  );
}

/**
 * A CV généré: its Annonce or its Cible, the CV as the PDF will show it (or, for a
 * draft ready to review, the `editor`), and the report (keywords covered with what
 * justifies them, Écarts, what the merge set aside).
 */
export function CvView({
  cv,
  failure,
  origins,
  editor,
  document = true,
}: {
  cv: CvRow;
  failure?: string;
  origins: FactOrigins;
  editor?: ReactNode;
  /** `false` when the page shows the CV beside, as for a frozen CV. */
  document?: boolean;
}) {
  return (
    <div className="space-y-8">
      {cv.source ? (
        <SourceView
          source={cv.source}
          addedAt={cv.createdAt}
          {...(cv.annonceId === undefined ? {} : { annonceId: cv.annonceId })}
        />
      ) : null}

      <GenerationProgress
        id={cv.id}
        initial={{
          generation: cv.generation,
          ...(cv.step ? { step: cv.step } : {}),
        }}
        {...(failure ? { failure } : {})}
      />

      {editor ??
        (document && cv.content ? <CvDocument content={cv.content} /> : null)}

      {cv.report ? <CvReport report={cv.report} origins={origins} /> : null}
    </div>
  );
}

const chip = "rounded-full px-3 py-1 text-sm font-medium";

/**
 * What the CV covers of the Annonce or the Cible: each keyword covered with the Faits
 * that justify it, the Écarts set apart, and what the merge refused.
 */
function CvReport({
  report,
  origins,
}: {
  report: Report;
  origins: FactOrigins;
}) {
  const covered = report.keywords.filter((keyword) => keyword.facts.length > 0);
  return (
    <section aria-labelledby="rapport" className="space-y-4">
      <h2 id="rapport" className="text-lg font-semibold">
        Rapport
      </h2>
      <div className="space-y-2">
        <h3 className="font-semibold">Écarts</h3>
        {report.gaps.length > 0 ? (
          <div className="space-y-2 rounded-xl bg-neutral p-4">
            <p className="m-0 text-sm text-ink">
              Mots-clés qu'aucun Fait du Corpus ne justifie : ils ne sont pas
              dans le CV.
            </p>
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {report.gaps.map((gap) => (
                <li
                  key={gap}
                  className={`${chip} bg-surface text-error shadow-[0_0_0_1px_var(--line)]`}
                >
                  {gap}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-muted">Aucun : chaque mot-clé est couvert.</p>
        )}
      </div>
      <div className="space-y-2">
        <h3 className="font-semibold">Mots-clés couverts</h3>
        {covered.length > 0 ? (
          <ul className="m-0 list-none space-y-2 p-0">
            {covered.map((keyword) => (
              <li key={keyword.term}>
                <details className="group rounded-lg bg-surface px-3 py-2 shadow-[0_0_0_1px_var(--line)]">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                    <span className={`${chip} bg-accent-soft text-accent`}>
                      {keyword.term}
                    </span>
                    <span className="text-sm text-muted">
                      justifié par{" "}
                      {keyword.facts.length === 1
                        ? "1 Fait"
                        : `${keyword.facts.length} Faits`}
                    </span>
                  </summary>
                  <ul className="mt-2 list-none space-y-2 p-0 text-sm">
                    {keyword.facts.map((fact) => {
                      const origin = origins[fact];
                      return (
                        <li key={fact} className="space-y-0.5">
                          <p className="m-0">« {origin?.text ?? fact} »</p>
                          {origin ? (
                            <a
                              href={origin.href}
                              className="font-medium text-accent underline"
                            >
                              {origin.element}
                            </a>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Aucun.</p>
        )}
      </div>
      {report.removed.length > 0 ? (
        <div className="space-y-2">
          <h3 className="font-semibold">Écarté par le garde-fou</h3>
          <p className="text-sm text-muted">
            Propositions du LLM que le Corpus ne justifie pas.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {report.removed.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
