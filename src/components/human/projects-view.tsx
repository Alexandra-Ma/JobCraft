"use client";

import { ArrowRight, ArrowUpRight, Maximize2, X } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import type { Lang } from "@/api/lang";
import type {
  Project,
  ProjectDetail,
  ProjectList,
} from "@/api/resources/projects";
import { formatPeriod } from "@/lib/period";
import { Fait } from "./fait";
import { NeighbourNav, useNeighbourNavigation } from "./neighbour-nav";

type Open = (id: string) => void;

const statusLabels: Record<Lang, Record<Project["status"], string>> = {
  fr: {
    live: "En ligne",
    delivered: "Livré, non déployé",
    "in-progress": "En cours",
  },
  en: {
    live: "Live",
    delivered: "Delivered, not deployed",
    "in-progress": "In progress",
  },
};

const texts = {
  fr: {
    draft: "Contenu provisoire",
    title: "Projets",
    empty: "Aucun Projet ne correspond à ces filtres.",
    skills: "Compétences",
    seeCaseStudy: "Voir l'étude de cas",
    enlarge: "Agrandir",
    close: "Fermer",
    gallery: "Galerie",
    back: "← Tous les projets",
    period: "Période",
    role: "Mon rôle",
    team: "Équipe",
    setting: "Cadre",
    link: "Lien",
    links: "Liens",
    context: "Contexte",
    skillsUsed: "Compétences mobilisées",
    challenges: "Défis et choix",
    result: "Résultat et statut",
    others: "Autres projets",
  },
  en: {
    draft: "Draft content",
    title: "Projects",
    empty: "No Project matches these filters.",
    skills: "Skills",
    seeCaseStudy: "See the case study",
    enlarge: "Enlarge",
    close: "Close",
    gallery: "Gallery",
    back: "← All projects",
    period: "Period",
    role: "My role",
    team: "Team",
    setting: "Setting",
    link: "Link",
    links: "Links",
    context: "Context",
    skillsUsed: "Skills used",
    challenges: "Challenges and choices",
    result: "Outcome and status",
    others: "Other projects",
  },
} as const;

/** En Portfolio, chaque statut a sa propre couleur de badge. */
const statusPortfolio: Record<Project["status"], string> = {
  live: "portfolio:bg-(--portfolio-live-bg) portfolio:text-(--portfolio-live-ink)",
  delivered: "portfolio:bg-accent-soft portfolio:text-badge-ink",
  "in-progress":
    "portfolio:bg-(--portfolio-wip-bg) portfolio:text-(--portfolio-wip-ink)",
};

const statusDots: Record<Project["status"], string> = {
  live: "bg-[#1f9d6b]",
  delivered: "bg-accent",
  "in-progress": "bg-[#d98a2b]",
};

export function StatusBadge({
  status,
  lang,
}: {
  status: Project["status"];
  lang: Lang;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full bg-neutral px-3 py-1 text-sm font-medium text-ink portfolio:font-bold ${statusPortfolio[status]}`}
    >
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${statusDots[status]}`}
      />
      {statusLabels[lang][status]}
    </span>
  );
}

function DraftBadge({ draft, lang }: { draft?: boolean; lang: Lang }) {
  if (!draft) return null;
  return (
    <span className="inline-flex items-center rounded-full px-3 py-1 text-sm font-medium text-muted shadow-[inset_0_0_0_1px_var(--line)] [border-style:dashed]">
      {texts[lang].draft}
    </span>
  );
}

function Screenshot({
  screenshot,
  sizes,
  eager = false,
  className = "",
}: {
  screenshot: Project["screenshots"][number];
  sizes: string;
  /** Visible dès l'arrivée : chargée tout de suite, en priorité (LCP). */
  eager?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={screenshot.url}
      alt={screenshot.alt}
      width={1200}
      height={750}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      unoptimized={screenshot.url.endsWith(".svg")}
      className={`h-auto w-full rounded-2xl bg-neutral object-cover ${className}`}
    />
  );
}

export function ProjectsView({
  list,
  onOpen,
  lang,
}: {
  list: ProjectList;
  onOpen: Open;
  lang: Lang;
}) {
  const t = texts[lang];
  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none">
      <h1 className="m-0 text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-[44px] portfolio:text-[clamp(2.375rem,1.7rem+2.6vw,4.5rem)] portfolio:leading-none portfolio:font-extrabold portfolio:tracking-[-0.045em]">
        {t.title}
      </h1>
      {list.data.length === 0 ? (
        <p className="m-0 text-muted">{t.empty}</p>
      ) : (
        <ul className="m-0 grid list-none gap-5 p-0 lg:grid-cols-2">
          {list.data.map((project, index) => (
            <li
              key={project.id}
              className="group relative flex flex-col gap-4 rounded-[20px] bg-page p-5 portfolio:p-4 portfolio:pb-6 portfolio:transition-[transform,box-shadow] portfolio:duration-250 portfolio:ease-(--portfolio-ease) portfolio:hover:-translate-y-1.5 portfolio:hover:shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-3)] motion-reduce:portfolio:hover:translate-y-0 portfolio:rounded-(--portfolio-radius-card) portfolio:bg-surface portfolio:shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-2)] transition-shadow hover:shadow-[0_0_0_1px_var(--line)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent motion-reduce:transition-none"
            >
              {project.screenshots[0] ? (
                <div className="overflow-hidden rounded-2xl">
                  <Screenshot
                    screenshot={project.screenshots[0]}
                    sizes="(min-width: 1024px) 40vw, 90vw"
                    // Les deux premières cartes, côte à côte sur grand écran.
                    eager={index < 2}
                    className="aspect-3/2 object-top portfolio:transition-transform portfolio:duration-400 portfolio:ease-(--portfolio-ease) portfolio:group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                </div>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={project.status} lang={lang} />
                <DraftBadge draft={project.draft} lang={lang} />
              </div>
              <h2 className="m-0 text-xl leading-snug font-bold">
                <button
                  type="button"
                  onClick={() => onOpen(project.id)}
                  // Sa zone cliquable, étirée, couvre toute la carte.
                  className="cursor-pointer text-left group-hover:text-accent after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none!"
                >
                  {project.title}
                </button>
              </h2>
              <p className="m-0 hidden text-sm font-medium text-muted portfolio:block">
                {project.period
                  ? `${formatPeriod(project.period, lang)} · `
                  : ""}
                {project.role}
              </p>
              <p className="m-0 text-body">{project.tagline}</p>
              {project.skills.length > 0 ? (
                <ul
                  aria-label={t.skills}
                  className="m-0 hidden list-none flex-wrap gap-1.5 p-0 portfolio:flex"
                >
                  {project.skills.map((skill) => (
                    <li
                      key={skill.id}
                      className="rounded-full bg-neutral px-2.5 py-1 text-[13px] font-medium text-badge-ink"
                    >
                      {skill.label}
                    </li>
                  ))}
                </ul>
              ) : null}
              <span
                aria-hidden="true"
                className="mt-auto hidden items-center gap-2 font-semibold text-accent portfolio:inline-flex"
              >
                {t.seeCaseStudy}
                <ArrowRight size={18} strokeWidth={1.8} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** Capture cliquable, agrandie dans une boîte de dialogue modale. */
function ZoomableScreenshot({
  screenshot,
  sizes,
  eager = false,
  lang,
}: {
  screenshot: Project["screenshots"][number];
  sizes: string;
  eager?: boolean;
  lang: Lang;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        aria-label={`${texts[lang].enlarge} : ${screenshot.alt}`}
        onClick={() => dialog.current?.showModal()}
        className="group relative block w-full cursor-zoom-in"
      >
        <Screenshot screenshot={screenshot} sizes={sizes} eager={eager} />
        <Maximize2
          aria-hidden="true"
          size={26}
          className="absolute top-3 right-3 rounded-md bg-surface p-1 text-ink opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
        />
      </button>
      <dialog
        ref={dialog}
        aria-label={screenshot.alt}
        className="m-auto max-h-[90dvh] w-[min(1200px,92vw)] rounded-2xl bg-surface p-4 backdrop:bg-[rgba(5,11,23,0.7)]"
      >
        <form method="dialog" className="mb-3 flex justify-end">
          <button
            type="submit"
            aria-label={texts[lang].close}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-neutral text-ink"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </form>
        <Screenshot screenshot={screenshot} sizes="92vw" />
      </dialog>
    </>
  );
}

function Gallery({
  screenshots,
  lang,
}: {
  screenshots: Project["screenshots"];
  lang: Lang;
}) {
  if (screenshots.length === 0) return null;

  return (
    <section aria-labelledby="project-gallery" className="flex flex-col gap-4">
      <h2
        id="project-gallery"
        className="m-0 text-xl font-bold portfolio:text-[clamp(1.625rem,1.3rem+1.2vw,2.25rem)] portfolio:leading-[1.1] portfolio:font-extrabold portfolio:tracking-[-0.03em]"
      >
        {texts[lang].gallery}
      </h2>
      <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {screenshots.map((screenshot) => (
          <li key={`${screenshot.url}-${screenshot.alt}`}>
            <figure className="m-0 flex flex-col gap-2">
              <ZoomableScreenshot
                screenshot={screenshot}
                sizes="(min-width: 1024px) 25vw, 90vw"
                lang={lang}
              />
              <figcaption className="text-sm text-muted">
                {screenshot.alt}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProjectView({
  project,
  onBack,
  onOpen,
  onOpenSkill,
  onOpenExperience,
  lang,
}: {
  project: ProjectDetail;
  onBack: () => void;
  onOpen: Open;
  onOpenSkill: Open;
  onOpenExperience: Open;
  lang: Lang;
}) {
  const t = texts[lang];
  const [cover, ...gallery] = project.screenshots;
  const { article, heading, openNeighbour } = useNeighbourNavigation(
    project.id,
    onOpen,
  );

  const facts = [
    project.period
      ? {
          term: t.period,
          value: formatPeriod(project.period, lang),
          fact: `${project.id}/Période`,
        }
      : null,
    { term: t.role, value: project.role, fact: `${project.id}/role` },
    project.team
      ? { term: t.team, value: project.team, fact: `${project.id}/Équipe` }
      : null,
  ].filter((fact) => fact !== null);

  return (
    <article
      ref={article}
      className="flex scroll-mt-4 flex-col gap-10 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none"
    >
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={onBack}
          className="w-fit cursor-pointer text-sm font-medium text-accent hover:text-accent-hover"
        >
          {t.back}
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1
            ref={heading}
            tabIndex={-1}
            className="m-0 text-4xl leading-tight font-bold tracking-[-0.03em] focus:outline-none sm:text-5xl portfolio:text-[clamp(2.375rem,1.7rem+2.6vw,4.5rem)] portfolio:leading-none portfolio:font-extrabold portfolio:tracking-[-0.045em]"
          >
            {project.title}
          </h1>
          <StatusBadge status={project.status} lang={lang} />
          <DraftBadge draft={project.draft} lang={lang} />
        </div>
        <p className="m-0 max-w-[60ch] text-xl leading-relaxed text-body portfolio:text-[clamp(1.0625rem,0.95rem+0.5vw,1.25rem)] portfolio:text-muted">
          {project.tagline}
        </p>
        <dl className="m-0 grid gap-4 rounded-2xl bg-page p-5 sm:grid-cols-2 lg:grid-cols-4 portfolio:mt-4 portfolio:p-7 portfolio:rounded-(--portfolio-radius-card) portfolio:bg-surface portfolio:shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-2)]">
          {facts.map((fact) => (
            <Fait key={fact.fact} id={fact.fact}>
              <dt className="text-sm text-muted">{fact.term}</dt>
              <dd className="m-0 mt-1 font-medium">{fact.value}</dd>
            </Fait>
          ))}
          <div>
            <dt className="text-sm text-muted">{t.setting}</dt>
            <dd className="m-0 mt-1 font-medium">
              {project.setting.type === "experience" ? (
                <button
                  type="button"
                  onClick={() =>
                    project.setting.type === "experience" &&
                    onOpenExperience(project.setting.experience.id)
                  }
                  className="cursor-pointer text-left text-accent hover:text-accent-hover"
                >
                  {project.setting.experience.employer}
                </button>
              ) : (
                project.setting.label
              )}
            </dd>
          </div>
          {project.links.length > 0 ? (
            <div>
              <dt className="text-sm text-muted">
                {project.links.length > 1 ? t.links : t.link}
              </dt>
              {project.links.map((link) => (
                <dd key={link.url} className="m-0 mt-1 font-medium">
                  <a
                    href={link.url}
                    className="inline-flex items-center gap-1 text-accent hover:text-accent-hover"
                  >
                    {link.label}
                    <ArrowUpRight aria-hidden="true" size={16} />
                  </a>
                </dd>
              ))}
            </div>
          ) : null}
        </dl>
      </div>

      {cover ? (
        <ZoomableScreenshot
          screenshot={cover}
          sizes="(min-width: 1024px) 60vw, 90vw"
          eager
          lang={lang}
        />
      ) : null}

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="project-context">
          <h2
            id="project-context"
            className="m-0 mb-3 text-xl font-bold portfolio:text-[clamp(1.625rem,1.3rem+1.2vw,2.25rem)] portfolio:leading-[1.1] portfolio:font-extrabold portfolio:tracking-[-0.03em]"
          >
            {t.context}
          </h2>
          <p className="m-0 text-lg leading-relaxed text-body">
            {project.context}
          </p>
        </section>
        <section aria-labelledby="project-contribution">
          <h2
            id="project-contribution"
            className="m-0 mb-3 text-xl font-bold portfolio:text-[clamp(1.625rem,1.3rem+1.2vw,2.25rem)] portfolio:leading-[1.1] portfolio:font-extrabold portfolio:tracking-[-0.03em]"
          >
            {t.role}
          </h2>
          <Fait
            id={`${project.id}/contribution`}
            as="p"
            className="m-0 text-lg leading-relaxed text-body"
          >
            {project.contribution}
          </Fait>
        </section>
      </div>

      {project.skills.length > 0 ? (
        <section aria-labelledby="project-skills">
          <h2
            id="project-skills"
            className="m-0 mb-3 text-xl font-bold portfolio:text-[clamp(1.625rem,1.3rem+1.2vw,2.25rem)] portfolio:leading-[1.1] portfolio:font-extrabold portfolio:tracking-[-0.03em]"
          >
            {t.skillsUsed}
          </h2>
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {project.skills.map((skill) => (
              <li key={skill.id}>
                <button
                  type="button"
                  onClick={() => onOpenSkill(skill.id)}
                  className="cursor-pointer rounded-full bg-neutral px-2.5 py-1 text-[13px] font-medium text-badge-ink hover:text-accent"
                >
                  {skill.label}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {project.challenges.length > 0 ? (
        <section aria-labelledby="project-challenges">
          <h2
            id="project-challenges"
            className="m-0 mb-4 text-xl font-bold portfolio:text-[clamp(1.625rem,1.3rem+1.2vw,2.25rem)] portfolio:leading-[1.1] portfolio:font-extrabold portfolio:tracking-[-0.03em]"
          >
            {t.challenges}
          </h2>
          <ol className="m-0 grid list-none gap-4 p-0 lg:grid-cols-3">
            {project.challenges.map((challenge, index) => (
              <li
                key={challenge.title}
                className="flex flex-col gap-2 rounded-[20px] bg-page p-6 portfolio:p-7 portfolio:rounded-(--portfolio-radius-card) portfolio:bg-surface portfolio:shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-2)]"
              >
                <span
                  aria-hidden="true"
                  className="font-mono text-sm font-medium text-accent portfolio:font-sans portfolio:text-[40px] portfolio:leading-none portfolio:font-extrabold portfolio:tracking-[-0.04em]"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="m-0 text-lg font-semibold">{challenge.title}</h3>
                <p className="m-0 leading-relaxed text-body">
                  {challenge.body}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section
        aria-labelledby="project-result"
        className="flex flex-wrap items-start justify-between gap-4 rounded-[20px] bg-accent-soft p-6 portfolio:rounded-(--portfolio-radius-panel) portfolio:bg-(image:--portfolio-hero) portfolio:p-8 portfolio:text-(--portfolio-hero-ink) sm:portfolio:p-12 print:bg-none print:text-ink"
      >
        <div className="max-w-[60ch]">
          <h2
            id="project-result"
            className="m-0 mb-2 text-xl font-bold portfolio:mb-4 portfolio:font-mono portfolio:text-[13px] portfolio:font-medium portfolio:tracking-[0.08em] portfolio:text-(--portfolio-hero-muted) portfolio:uppercase"
          >
            {t.result}
          </h2>
          <p className="m-0 text-lg leading-relaxed text-body portfolio:text-[clamp(1.25rem,1rem+1vw,1.75rem)] portfolio:leading-snug portfolio:font-semibold portfolio:text-(--portfolio-hero-ink) print:text-body">
            {project.result}
          </p>
        </div>
        <StatusBadge status={project.status} lang={lang} />
      </section>

      <Gallery screenshots={gallery} lang={lang} />

      <NeighbourNav
        label={t.others}
        previous={project.previous}
        next={project.next}
        onOpen={openNeighbour}
        lang={lang}
      />
    </article>
  );
}
