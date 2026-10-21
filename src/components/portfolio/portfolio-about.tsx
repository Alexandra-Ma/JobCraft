"use client";

import { ArrowRight, Quote } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { apiBasePath } from "@/api/openapi";
import type { ExperienceList } from "@/api/resources/experiences";
import type { Profile } from "@/api/resources/profile";
import type { ProjectList } from "@/api/resources/projects";
import type { Lang } from "@/assistant/router";
import { currentExperience, projectCounts, techYears } from "@/lib/key-figures";
import { formatPeriod } from "@/lib/period";
import { EmployerLogo } from "../human/experiences-view";
import { StatusBadge } from "../human/projects-view";

const texts = {
  fr: {
    title: "À propos",
    years: "ans d'expérience en développement web et mobile",
    projects: (live: number) =>
      live > 0
        ? `projets présentés, dont ${live} en ligne`
        : "projets présentés",
    now: "En ce moment",
    seeExperience: "Voir l'expérience",
    featured: "Projet phare",
    seeProject: "Voir le projet",
  },
  en: {
    title: "About",
    years: "years of web and mobile development",
    projects: (live: number) =>
      live > 0 ? `projects showcased, ${live} live` : "projects showcased",
    now: "Currently",
    seeExperience: "See the experience",
    featured: "Featured project",
    seeProject: "See the project",
  },
} as const;

/** Un appel à l'API, comme le reste de l'interface (ADR 0001) ; `null` tant qu'il n'a pas répondu. */
function useApi<T>(path: string): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBasePath}${path}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<T>) : null,
      )
      .then(setData)
      .catch(() => {
        // Sans réponse, la carte correspondante n'est simplement pas affichée.
      });
    return () => controller.abort();
  }, [path]);
  return data;
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function KeyFigure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-3xl bg-surface p-7 shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-1)]">
      <span className="text-[52px] leading-none font-extrabold tracking-[-0.04em] text-accent">
        {value}
      </span>
      <span className="text-[15px] leading-snug text-muted">{label}</span>
    </div>
  );
}

function HighlightCard({
  eyebrow,
  action,
  onOpen,
  tinted = false,
  children,
}: {
  eyebrow: ReactNode;
  action: string;
  onOpen: () => void;
  tinted?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`group relative flex flex-col gap-4 rounded-(--portfolio-radius-card) p-8 transition-[transform,box-shadow] duration-250 ease-(--portfolio-ease) hover:-translate-y-1.5 hover:shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-3)] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        tinted
          ? "bg-accent-soft shadow-[0_0_0_1px_var(--line)]"
          : "bg-surface shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-2)]"
      }`}
    >
      {eyebrow}
      {children}
      <button
        type="button"
        onClick={onOpen}
        // Sa zone cliquable, étirée, couvre toute la carte.
        className="mt-auto inline-flex w-fit cursor-pointer items-center gap-2 border-0 bg-transparent p-0 font-semibold text-accent after:absolute after:inset-0 after:rounded-(--portfolio-radius-card) focus-visible:outline-none!"
      >
        {action}
        <ArrowRight aria-hidden="true" size={18} strokeWidth={1.8} />
      </button>
    </div>
  );
}

const eyebrowClass =
  "m-0 font-mono text-[13px] font-medium tracking-[0.08em] text-accent uppercase";

/**
 * « À propos » du Portfolio : le résumé, des chiffres clés calculés depuis l'API, le poste
 * actuel et le Projet mis en avant. La bannière montre déjà la photo, le nom et les actions.
 */
export function PortfolioAbout({
  profile,
  lang,
  onOpenExperience,
  onOpenProject,
}: {
  profile: Profile;
  lang: Lang;
  onOpenExperience: (id: string) => void;
  onOpenProject: (id: string) => void;
}) {
  const query = lang === "en" ? "?lang=en" : "";
  const experiences = useApi<ExperienceList>(`/experiences${query}`);
  const projects = useApi<ProjectList>(`/projects${query}`);
  const t = texts[lang];

  const years = experiences
    ? techYears(experiences.data, currentMonth())
    : null;
  const counts = projects ? projectCounts(projects.data) : null;
  const current = experiences ? currentExperience(experiences.data) : undefined;
  const featured = projects?.data.find((project) => project.featured);

  return (
    <article className="flex flex-col gap-(--portfolio-space-section)">
      <section className="grid gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col gap-5 lg:col-span-8">
          <h1 className={eyebrowClass}>{t.title}</h1>
          <figure className="m-0">
            <Quote
              aria-hidden="true"
              size={56}
              strokeWidth={1.4}
              className="text-accent opacity-90"
            />
            <blockquote className="m-0 mt-4 text-[clamp(1.5rem,1.1rem+1.5vw,2.25rem)] leading-[1.4] font-medium tracking-[-0.015em] text-ink">
              {profile.summary}
            </blockquote>
          </figure>
        </div>
        {years !== null || counts ? (
          <div className="flex flex-col gap-3.5 lg:col-span-4 lg:pt-10">
            {years !== null ? (
              <KeyFigure value={`${years}+`} label={t.years} />
            ) : null}
            {counts && counts.total > 0 ? (
              <KeyFigure
                value={String(counts.total)}
                label={t.projects(counts.live)}
              />
            ) : null}
          </div>
        ) : null}
      </section>

      {current || featured ? (
        <section className="grid gap-6 md:grid-cols-2">
          {current ? (
            <HighlightCard
              eyebrow={<p className={eyebrowClass}>{t.now}</p>}
              action={t.seeExperience}
              onOpen={() => onOpenExperience(current.id)}
            >
              <span className="flex items-center gap-4">
                <EmployerLogo employer={current.employer} size={56} />
                <span className="flex flex-col gap-0.5">
                  <span className="text-xl font-bold text-ink">
                    {current.title}
                  </span>
                  <span className="text-[15px] text-muted">
                    {current.employer.name} · {formatPeriod(current.period)}
                  </span>
                </span>
              </span>
            </HighlightCard>
          ) : null}
          {featured ? (
            <HighlightCard
              tinted
              eyebrow={
                <span className="flex flex-wrap items-center justify-between gap-3">
                  <p className={eyebrowClass}>{t.featured}</p>
                  <StatusBadge status={featured.status} />
                </span>
              }
              action={t.seeProject}
              onOpen={() => onOpenProject(featured.id)}
            >
              <span className="text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
                {featured.title}
              </span>
              <span className="text-base leading-normal text-body">
                {featured.tagline}
              </span>
            </HighlightCard>
          ) : null}
        </section>
      ) : null}
    </article>
  );
}
