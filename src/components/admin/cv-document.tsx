import type { GeneratedCv } from "@/generator/cv";
import { cvLayout } from "@/generator/cv-layout";

/**
 * The CV laid out by the ATS template, in the page: the same blocks as the PDF and the
 * DOCX (`cvLayout`). A bullet added by hand says so, for the review only.
 */
export function CvDocument({
  content,
  photo,
}: {
  content: GeneratedCv;
  /** The Profile's photo, shown when the CV asks for it. */
  photo?: { src: string; alt: string };
}) {
  const layout = cvLayout(content);
  return (
    <article
      aria-labelledby="cv-name"
      className="space-y-4 rounded-xl bg-surface p-6 text-ink shadow-[0_0_0_1px_var(--line)]"
    >
      <header className="flex flex-col items-start gap-3 rounded-xl bg-accent-soft p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
        {layout.photo && photo ? (
          // biome-ignore lint/performance/noImgElement: a small portrait in a preview, as the PDF shows it.
          <img
            src={photo.src}
            alt={photo.alt}
            className="size-16 flex-none rounded-full object-cover sm:size-20"
          />
        ) : null}
        <div className="min-w-0 space-y-0.5">
          <h2 id="cv-name" className="text-2xl font-bold text-badge-ink">
            {layout.name}
          </h2>
          <p className="font-semibold">{layout.title}</p>
          {layout.contacts.map((contact) => (
            <p key={contact} className="break-all text-muted">
              {contact}
            </p>
          ))}
        </div>
      </header>
      {layout.sections.map((section, index) => (
        <section
          key={section.heading}
          aria-labelledby={`cv-section-${index}`}
          className="space-y-2"
        >
          <h3
            id={`cv-section-${index}`}
            className="border-b border-line-soft pb-1 text-lg font-semibold text-accent uppercase"
          >
            {section.heading}
          </h3>
          {section.text ? <p>{section.text}</p> : null}
          {section.entries?.map((entry) => (
            <div
              key={`${entry.title} ${entry.organization} ${entry.details}`}
              className="space-y-0.5"
            >
              <p className="font-semibold">{entry.title}</p>
              <p className="text-muted italic">
                <span className="text-accent">{entry.organization}</span>,{" "}
                {entry.details}
              </p>
              {entry.bullets.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 marker:text-accent">
                  {entry.bullets.map((bullet, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: bullets being typed can share a text; the order is the identity.
                    <li key={index}>
                      {bullet.text}
                      {bullet.manual ? (
                        <span className="text-xs text-muted">
                          {" "}
                          (ajoutée à la main)
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </section>
      ))}
    </article>
  );
}
