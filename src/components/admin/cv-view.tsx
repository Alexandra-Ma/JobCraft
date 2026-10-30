import type { CvRow } from "@/corpus/cv-store";
import {
  aimOf,
  type Bullet,
  type CvSource,
  sectionTitles,
} from "@/generator/cv";
import { GenerationProgress } from "./generation-progress";

/** « 2025-03 » → « mars 2025 ». */
const month = (value: string) => {
  const [year, number] = value.split("-");
  const date = new Date(Date.UTC(Number(year), Number(number) - 1, 1));
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
};

/** The text as the PDF will show it; the Faits it cites show on selection (ticket 06). */
function BulletText({ bullet }: { bullet: Bullet }) {
  return (
    <>
      {bullet.text}
      {"facts" in bullet ? null : (
        <span className="text-xs text-muted"> (ajoutée à la main)</span>
      )}
    </>
  );
}

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** The Annonce or the Cible the CV was written for; the Annonce can be read again. */
function SourceView({
  source,
  addedAt,
}: {
  source: CvSource;
  addedAt: string;
}) {
  const aim = aimOf(source);
  const annonce = source.kind === "annonce" ? source.annonce : undefined;
  return (
    <section aria-labelledby="source" className="space-y-2">
      <h2 id="source" className="text-lg font-semibold">
        {annonce ? "Annonce" : "Cible"}
      </h2>
      <p>
        {aim.title}
        {aim.company ? ` · ${aim.company}` : ""}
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
 * A CV généré, read only: its Cible, the CV as the PDF will show it, and the report
 * (keywords covered, Écarts, what the merge set aside).
 */
export function CvView({ cv, failure }: { cv: CvRow; failure?: string }) {
  return (
    <div className="space-y-8">
      {cv.source ? (
        <SourceView source={cv.source} addedAt={cv.createdAt} />
      ) : null}

      <GenerationProgress
        id={cv.id}
        initial={{
          generation: cv.generation,
          ...(cv.step ? { step: cv.step } : {}),
        }}
        {...(failure ? { failure } : {})}
      />

      {cv.content ? (
        <article
          aria-labelledby="cv-name"
          className="space-y-5 rounded-xl bg-surface p-6 text-ink shadow-[0_0_0_1px_var(--line)]"
        >
          <header className="space-y-1">
            <h2 id="cv-name" className="text-2xl font-bold">
              {cv.content.header.name}
            </h2>
            <p className="font-semibold">{cv.content.header.title}</p>
            <p className="text-muted">
              {[
                cv.content.header.email,
                cv.content.header.phone,
                ...cv.content.header.links.map((link) => link.url),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </header>
          <section aria-labelledby="cv-profil" className="space-y-1">
            <h3
              id="cv-profil"
              className="font-semibold uppercase tracking-wide"
            >
              Profil
            </h3>
            <p>
              <BulletText bullet={cv.content.summary} />
            </p>
          </section>
          {cv.content.sections.map((section) => (
            <section
              key={section.kind}
              aria-labelledby={`cv-${section.kind}`}
              className="space-y-2"
            >
              <h3
                id={`cv-${section.kind}`}
                className="font-semibold uppercase tracking-wide"
              >
                {sectionTitles[section.kind]}
              </h3>
              {section.kind === "experience"
                ? section.items.map((item) => (
                    <div key={item.experienceId} className="space-y-1">
                      <p className="font-semibold">
                        {item.title} · {item.employer}
                      </p>
                      <p className="text-sm text-muted">
                        {month(item.start)} –{" "}
                        {item.end ? month(item.end) : "aujourd'hui"} ·{" "}
                        {item.location}
                      </p>
                      <ul className="list-disc space-y-1 pl-5">
                        {item.bullets.map((bullet) => (
                          <li key={bullet.text}>
                            <BulletText bullet={bullet} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                : null}
              {section.kind === "skills" ? (
                <p>{section.skills.map((skill) => skill.label).join(", ")}</p>
              ) : null}
              {section.kind === "education"
                ? section.items.map((item) => (
                    <p key={item.educationId}>
                      {item.title} · {item.school}, {item.location} ·{" "}
                      {item.year}
                    </p>
                  ))
                : null}
              {section.kind === "languages" ? (
                <p>
                  {section.languages
                    .map((language) =>
                      language.level
                        ? `${language.label} (${language.level})`
                        : language.label,
                    )
                    .join(", ")}
                </p>
              ) : null}
            </section>
          ))}
        </article>
      ) : null}

      {cv.report ? (
        <section aria-labelledby="rapport" className="space-y-4">
          <h2 id="rapport" className="text-lg font-semibold">
            Rapport
          </h2>
          <div className="space-y-2">
            <h3 className="font-semibold">Mots-clés couverts</h3>
            {cv.report.keywords.some((keyword) => keyword.facts.length > 0) ? (
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {cv.report.keywords
                  .filter((keyword) => keyword.facts.length > 0)
                  .map((keyword) => (
                    <li
                      key={keyword.term}
                      className="rounded-full bg-accent-soft px-3 py-1 text-sm font-medium text-accent"
                    >
                      {keyword.term}
                    </li>
                  ))}
              </ul>
            ) : (
              <p className="text-muted">Aucun.</p>
            )}
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">Écarts</h3>
            {cv.report.gaps.length > 0 ? (
              <>
                <p className="text-sm text-muted">
                  Mots-clés qu'aucun Fait du Corpus ne justifie : ils ne sont
                  pas dans le CV.
                </p>
                <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                  {cv.report.gaps.map((gap) => (
                    <li
                      key={gap}
                      className="rounded-full bg-neutral px-3 py-1 text-sm font-medium text-error"
                    >
                      {gap}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-muted">Aucun.</p>
            )}
          </div>
          {cv.report.removed.length > 0 ? (
            <div className="space-y-2">
              <h3 className="font-semibold">Écarté par le garde-fou</h3>
              <p className="text-sm text-muted">
                Propositions du LLM que le Corpus ne justifie pas.
              </p>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {cv.report.removed.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
