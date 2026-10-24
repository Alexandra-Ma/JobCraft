"use client";

import { Printer } from "lucide-react";
import Image from "next/image";
import type { Lang } from "@/api/lang";
import type { Resume } from "@/api/resources/resume";
import { formatPeriod } from "@/lib/period";
import { domainLabels } from "./experiences-view";
import { StatusBadge } from "./projects-view";
import { categoryLabels } from "./skills-view";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 print:gap-2">
      <h2
        id={id}
        className="m-0 border-b border-line-soft pb-2 text-sm font-semibold tracking-[0.08em] text-accent uppercase break-after-avoid print:border-accent/30"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

const texts = {
  fr: {
    print: "Imprimer / enregistrer en PDF",
    experience: "Expérience",
    before: "Avant le code",
    skills: "Compétences",
    projects: "Projets",
    education: "Formation",
  },
  en: {
    print: "Print / save as PDF",
    experience: "Experience",
    before: "Before code",
    skills: "Skills",
    projects: "Projects",
    education: "Education",
  },
} as const;

/** Tout le CV sur une page, pensé pour être lu à l'écran comme imprimé. */
export function ResumeView({ resume, lang }: { resume: Resume; lang: Lang }) {
  const t = texts[lang];
  const { profile, contact } = resume;
  const tech = resume.experiences.filter((e) => e.domain === "tech");
  const before = resume.experiences.filter((e) => e.domain !== "tech");
  const categories = Object.entries(categoryLabels[lang])
    .map(([category, label]) => ({
      label,
      skills: resume.skills.filter((skill) => skill.category === category),
    }))
    .filter((group) => group.skills.length > 0);

  return (
    <article className="flex flex-col gap-10 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 print:gap-6 print:rounded-none print:p-0 print:text-black print:shadow-none">
      <div className="flex justify-end print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-accent px-5 font-semibold text-on-accent hover:bg-accent-hover"
        >
          <Printer aria-hidden="true" size={18} strokeWidth={1.8} />
          {t.print}
        </button>
      </div>

      {/* À l'impression, l'en-tête reprend la bannière du Portfolio, qui, elle, n'est pas imprimée. */}
      <div className="flex flex-col gap-3 print:gap-5">
        <header className="cv-banniere relative flex flex-col gap-3 print:flex-row print:items-center print:gap-7 print:overflow-hidden print:rounded-[24px] print:bg-(image:--portfolio-hero) print:px-9 print:py-7 print:text-(--portfolio-hero-ink)">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 hidden size-[300px] text-(--portfolio-hero-deco) print:block"
            viewBox="0 0 520 520"
            fill="none"
            stroke="currentColor"
          >
            <circle cx="260" cy="260" r="258" strokeWidth="3" />
            <circle cx="260" cy="260" r="180" strokeWidth="3" />
          </svg>
          <div className="relative hidden size-24 flex-none print:block">
            <span
              aria-hidden="true"
              className="absolute -inset-6 rounded-full bg-(image:--portfolio-halo)"
            />
            <Image
              src={profile.photo.url}
              alt={profile.photo.alt}
              width={96}
              height={96}
              loading="eager"
              unoptimized={profile.photo.url.endsWith(".svg")}
              className="relative size-24 rounded-full border-[3px] border-white/55 bg-white/18 object-cover"
            />
          </div>
          <div className="relative flex min-w-0 flex-col gap-3 print:gap-1">
            <h1 className="m-0 text-4xl leading-none font-bold tracking-[-0.035em] sm:text-5xl print:text-[34px] print:font-extrabold">
              {profile.name}
            </h1>
            <p className="m-0 text-xl font-medium text-accent print:text-lg print:font-semibold print:text-(--portfolio-hero-ink)">
              {profile.title}
            </p>
            <p className="m-0 hidden text-sm text-(--portfolio-hero-muted) print:block">
              {profile.tagline}
            </p>
            <p className="m-0 text-sm text-muted print:mt-2 print:text-xs print:text-(--portfolio-hero-muted)">
              {profile.location} · {contact.email}
              {contact.links.map((link) => (
                <span key={link.id}>
                  {" · "}
                  <a
                    href={link.url}
                    className="text-muted print:text-(--portfolio-hero-muted)"
                  >
                    {link.url.replace(/^https:\/\/(www\.)?/, "")}
                  </a>
                </span>
              ))}
            </p>
          </div>
        </header>
        <p className="m-0 max-w-[70ch] text-lg leading-relaxed text-body print:max-w-none print:text-sm">
          {profile.summary}
        </p>
      </div>

      <Section id="resume-experiences" title={t.experience}>
        <ol className="m-0 flex list-none flex-col gap-6 p-0 print:gap-3">
          {tech.map((experience) => (
            <li key={experience.id} className="break-inside-avoid">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="m-0 text-lg font-semibold">
                  {experience.title}
                </h3>
                <span className="text-sm text-muted">
                  {formatPeriod(experience.period, lang)}
                </span>
              </div>
              <p className="m-0 text-sm text-muted">
                <span className="print:font-medium print:text-accent">
                  {experience.employer.name}
                </span>{" "}
                · {experience.employer.location}
              </p>
              <ul className="m-0 mt-2 flex list-disc flex-col gap-1 pl-5 leading-relaxed text-body marker:text-muted print:mt-1 print:marker:text-accent print:gap-0 print:text-sm print:leading-snug">
                {experience.missions.map((mission) => (
                  <li key={mission}>{mission}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="resume-before" title={t.before}>
        <ul className="m-0 flex list-none flex-col gap-2 p-0 print:gap-1 print:text-sm">
          {before.map((experience) => (
            <li
              key={experience.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 break-inside-avoid print:grid print:grid-cols-[1fr_auto]"
            >
              <span>
                <span className="font-semibold">{experience.title}</span>
                <span className="text-sm text-muted">
                  {" "}
                  · {experience.employer.name} ·{" "}
                  {domainLabels[lang][experience.domain]}
                </span>
              </span>
              <span className="text-sm text-muted">
                {formatPeriod(experience.period, lang)}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="resume-skills" title={t.skills}>
        <dl className="m-0 grid gap-3 sm:grid-cols-[max-content_1fr] sm:gap-x-6 print:gap-1 print:text-sm">
          {categories.map((group) => (
            <div key={group.label} className="contents break-inside-avoid">
              <dt className="font-semibold print:text-accent">{group.label}</dt>
              <dd className="m-0 text-body">
                {group.skills
                  .map((skill) =>
                    skill.level
                      ? `${skill.label} (${skill.level})`
                      : skill.label,
                  )
                  .join(", ")}
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="resume-projects" title={t.projects}>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 print:grid-cols-2 print:gap-2">
          {resume.projects.map((project) => (
            <li
              key={project.id}
              className="flex flex-col gap-1.5 break-inside-avoid"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="m-0 text-base font-semibold">{project.title}</h3>
                <StatusBadge status={project.status} lang={lang} />
              </div>
              <p className="m-0 text-sm leading-relaxed text-body">
                {project.tagline}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="resume-education" title={t.education}>
        <ul className="m-0 flex list-none flex-col gap-2 p-0 print:gap-1 print:text-sm">
          {resume.education.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-baseline justify-between gap-x-4 break-inside-avoid print:grid print:grid-cols-[1fr_auto]"
            >
              <span>
                <span className="font-semibold">{entry.title}</span>
                <span className="text-sm text-muted">
                  {" "}
                  · {entry.school.name}, {entry.school.location}
                </span>
              </span>
              <span className="text-sm text-muted">{entry.year}</span>
            </li>
          ))}
        </ul>
      </Section>
    </article>
  );
}
