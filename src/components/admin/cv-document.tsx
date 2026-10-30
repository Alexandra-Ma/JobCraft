import { type Bullet, type GeneratedCv, sectionTitles } from "@/generator/cv";

/** « 2025-03 » → « mars 2025 ». */
export const month = (value: string) => {
  const [year, number] = value.split("-");
  const date = new Date(Date.UTC(Number(year), Number(number) - 1, 1));
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
};

/** The text as the PDF will show it; a bullet added by hand says so, for the review. */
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

/** The CV as the PDF will show it: what the CV page shows, and the live preview. */
export function CvDocument({ content }: { content: GeneratedCv }) {
  return (
    <article
      aria-labelledby="cv-name"
      className="space-y-5 rounded-xl bg-surface p-6 text-ink shadow-[0_0_0_1px_var(--line)]"
    >
      <header className="space-y-1">
        <h2 id="cv-name" className="text-2xl font-bold">
          {content.header.name}
        </h2>
        <p className="font-semibold">{content.header.title}</p>
        <p className="text-muted">
          {[
            content.header.email,
            content.header.phone,
            ...content.header.links.map((link) => link.url),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </header>
      <section aria-labelledby="cv-profil" className="space-y-1">
        <h3 id="cv-profil" className="font-semibold uppercase tracking-wide">
          Profil
        </h3>
        <p>
          <BulletText bullet={content.summary} />
        </p>
      </section>
      {content.sections.map((section) => (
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
                    {item.bullets.map((bullet, index) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: bullets being typed can share a text; the order is the identity.
                      <li key={index}>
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
                  {item.title} · {item.school}, {item.location} · {item.year}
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
  );
}
