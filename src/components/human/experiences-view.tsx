import type { Lang } from "@/api/lang";
import type {
  Experience,
  ExperienceDetail,
  ExperienceList,
} from "@/api/resources/experiences";
import { monogram } from "@/lib/monogram";
import { formatPeriod } from "@/lib/period";
import { NeighbourNav, useNeighbourNavigation } from "./neighbour-nav";

export type OpenExperience = (id: string) => void;
export type OpenSkill = (id: string) => void;

export const domainLabels: Record<
  Lang,
  Record<Experience["domain"], string>
> = {
  fr: {
    tech: "Tech",
    legal: "Juridique",
    "real-estate": "Immobilier",
    admin: "Administratif",
    retail: "Commerce",
    industry: "Industrie",
  },
  en: {
    tech: "Tech",
    legal: "Legal",
    "real-estate": "Real estate",
    admin: "Administration",
    retail: "Retail",
    industry: "Industry",
  },
};

const texts = {
  fr: {
    skills: "Compétences",
    current: "Poste actuel",
    all: "Tout",
    domain: "Domaine",
    title: "Parcours",
    main: "Développement",
    before: "Avant le code",
    empty: "Aucune Expérience ne correspond à ces filtres.",
    back: "← Tout le parcours",
    missions: "Missions",
    skillsUsed: "Compétences mobilisées",
    others: "Autres expériences",
  },
  en: {
    skills: "Skills",
    current: "Current role",
    all: "All",
    domain: "Domain",
    title: "Experience",
    main: "Development",
    before: "Before code",
    empty: "No Experience matches these filters.",
    back: "← All experience",
    missions: "Responsibilities",
    skillsUsed: "Skills used",
    others: "Other experiences",
  },
} as const;

/** L'icône de l'employeur, à défaut ses initiales. */
export function EmployerLogo({
  employer,
  size = 44,
}: {
  employer: Experience["employer"];
  size?: number;
}) {
  return employer.icon ? (
    // biome-ignore lint/performance/noImgElement: petite icône affichée à taille fixe, sans optimisation utile
    <img
      src={employer.icon.url}
      alt={employer.icon.alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 self-start rounded-xl bg-white object-contain p-1.5 shadow-[0_0_0_1px_var(--line)]"
    />
  ) : (
    <span
      role="img"
      aria-label={`Logo ${employer.name}`}
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center self-start rounded-xl bg-surface text-sm font-bold text-ink shadow-[0_0_0_1px_var(--line)]"
    >
      {monogram(employer.name)}
    </span>
  );
}

export function SkillLinks({
  skills,
  onOpenSkill,
  lang,
}: {
  skills: Experience["skills"];
  onOpenSkill: OpenSkill;
  lang: Lang;
}) {
  if (skills.length === 0) return null;
  return (
    <ul
      aria-label={texts[lang].skills}
      className="m-0 flex list-none flex-wrap gap-1.5 p-0"
    >
      {skills.map((skill) => (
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
  );
}

function DetailedItem({
  experience,
  onOpen,
  onOpenSkill,
  lang,
}: {
  experience: Experience;
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
  lang: Lang;
}) {
  return (
    <li className="relative flex flex-col gap-4 rounded-[20px] bg-page p-6 sm:flex-row portfolio:p-7 portfolio:rounded-(--portfolio-radius-card) portfolio:bg-surface portfolio:shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-2)] sm:gap-5">
      {/* En Portfolio, un point sur la frise chronologique. */}
      <span
        aria-hidden="true"
        className="absolute top-9 -left-[27px] hidden size-3 rounded-full bg-accent ring-4 ring-page portfolio:block"
      />
      <EmployerLogo employer={experience.employer} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="m-0 mb-2 hidden flex-wrap items-center gap-2 portfolio:flex">
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px] font-bold text-badge-ink">
              {domainLabels[lang][experience.domain]}
            </span>
            {experience.period.end === null ? (
              <span className="text-[13px] font-semibold text-accent">
                {texts[lang].current}
              </span>
            ) : null}
          </p>
          <h3 className="m-0 text-lg leading-snug font-semibold">
            <button
              type="button"
              onClick={() => onOpen(experience.id)}
              className="cursor-pointer text-left hover:text-accent"
            >
              {experience.title}
            </button>
          </h3>
          <p className="m-0 mt-1 text-sm text-muted">
            {experience.employer.name} · {experience.employer.location} ·{" "}
            {formatPeriod(experience.period, lang)}
          </p>
        </div>
        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-body marker:text-muted">
          {experience.missions.map((mission) => (
            <li key={mission}>{mission}</li>
          ))}
        </ul>
        <SkillLinks
          skills={experience.skills}
          onOpenSkill={onOpenSkill}
          lang={lang}
        />
      </div>
    </li>
  );
}

function ExperienceSection({
  id,
  title,
  experiences,
  onOpen,
  onOpenSkill,
  lang,
}: {
  id: string;
  title: string;
  experiences: Experience[];
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
  lang: Lang;
}) {
  if (experiences.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2
        id={id}
        className="m-0 text-xl font-bold portfolio:text-[clamp(1.625rem,1.3rem+1.2vw,2.25rem)] portfolio:leading-[1.1] portfolio:font-extrabold portfolio:tracking-[-0.03em]"
      >
        {title}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0 portfolio:relative portfolio:gap-5 portfolio:pl-8 portfolio:before:absolute portfolio:before:inset-y-4 portfolio:before:left-[11px] portfolio:before:w-0.5 portfolio:before:rounded-full portfolio:before:bg-line">
        {experiences.map((experience) => (
          <DetailedItem
            key={experience.id}
            experience={experience}
            onOpen={onOpen}
            onOpenSkill={onOpenSkill}
            lang={lang}
          />
        ))}
      </ul>
    </section>
  );
}

/**
 * Le parcours tech, puis le parcours antérieur, dans deux sections.
 * Quand un domaine est demandé explicitement, une seule section le présente.
 */
/** Filtre par domaine, en boutons arrondis : en Portfolio, il remplace le panneau de paramètres. */
function DomainFilter({
  current,
  onFilter,
  lang,
}: {
  current?: Experience["domain"];
  onFilter: (domain?: Experience["domain"]) => void;
  lang: Lang;
}) {
  const options: [Experience["domain"] | undefined, string][] = [
    [undefined, texts[lang].all],
    ...(Object.entries(domainLabels[lang]) as [Experience["domain"], string][]),
  ];
  return (
    <fieldset className="m-0 hidden border-0 p-0 portfolio:block print:hidden">
      <legend className="sr-only">{texts[lang].domain}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([domain, label]) => {
          const active = domain === current;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => onFilter(domain)}
              className={`min-h-11 cursor-pointer rounded-full border-0 px-4 text-[15px] ${
                active
                  ? "bg-(--portfolio-accent-fill) font-bold text-(--portfolio-on-accent)"
                  : "bg-surface font-medium text-body shadow-[inset_0_0_0_1px_var(--line)] hover:bg-(--portfolio-hover)"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ExperiencesView({
  list,
  onOpen,
  onOpenSkill,
  onFilter,
  lang,
}: {
  list: ExperienceList;
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
  /** Filtre la liste par domaine (affiché en Portfolio seulement). */
  onFilter?: (domain?: Experience["domain"]) => void;
  lang: Lang;
}) {
  const t = texts[lang];
  const explicit = Boolean(list.meta.domain);
  const main = list.data.filter(
    (experience) => explicit || experience.domain === "tech",
  );
  const before = list.data.filter(
    (experience) => !explicit && experience.domain !== "tech",
  );

  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none">
      <h1 className="m-0 text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-[44px] portfolio:text-[clamp(2.375rem,1.7rem+2.6vw,4.5rem)] portfolio:leading-none portfolio:font-extrabold portfolio:tracking-[-0.045em]">
        {t.title}
      </h1>
      {onFilter ? (
        <DomainFilter
          current={list.meta.domain}
          onFilter={onFilter}
          lang={lang}
        />
      ) : null}

      <ExperienceSection
        id="experiences-main"
        title={
          explicit && list.meta.domain
            ? domainLabels[lang][list.meta.domain]
            : t.main
        }
        experiences={main}
        onOpen={onOpen}
        onOpenSkill={onOpenSkill}
        lang={lang}
      />
      <ExperienceSection
        id="experiences-before"
        title={t.before}
        experiences={before}
        onOpen={onOpen}
        onOpenSkill={onOpenSkill}
        lang={lang}
      />

      {list.data.length === 0 ? (
        <p className="m-0 text-muted">{t.empty}</p>
      ) : null}
    </article>
  );
}

export function ExperienceView({
  experience,
  onBack,
  onOpen,
  onOpenSkill,
  lang,
}: {
  experience: ExperienceDetail;
  onBack: () => void;
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
  lang: Lang;
}) {
  const t = texts[lang];
  const { article, heading, openNeighbour } = useNeighbourNavigation(
    experience.id,
    onOpen,
  );

  return (
    <article
      ref={article}
      className="flex scroll-mt-4 flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none"
    >
      <button
        type="button"
        onClick={onBack}
        className="w-fit cursor-pointer text-sm font-medium text-accent hover:text-accent-hover"
      >
        {t.back}
      </button>
      <div className="flex flex-wrap items-center gap-5">
        <EmployerLogo employer={experience.employer} size={64} />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm font-medium text-accent">
            {experience.employer.name} · {experience.employer.location}
          </p>
          <h1
            ref={heading}
            tabIndex={-1}
            className="m-0 mt-1 text-3xl leading-tight font-bold tracking-[-0.03em] focus:outline-none sm:text-4xl"
          >
            {experience.title}
          </h1>
          <p className="m-0 mt-2 text-muted">
            {formatPeriod(experience.period, lang)} ·{" "}
            {domainLabels[lang][experience.domain]}
          </p>
        </div>
      </div>
      {experience.context ? (
        <p className="m-0 text-lg text-body">{experience.context}</p>
      ) : null}
      <section aria-labelledby="experience-missions">
        <h2 id="experience-missions" className="m-0 mb-3 text-lg font-semibold">
          {t.missions}
        </h2>
        <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-lg leading-relaxed text-body marker:text-muted">
          {experience.missions.map((mission) => (
            <li key={mission}>{mission}</li>
          ))}
        </ul>
      </section>
      {experience.skills.length > 0 ? (
        <section aria-labelledby="experience-skills">
          <h2 id="experience-skills" className="m-0 mb-3 text-lg font-semibold">
            {t.skillsUsed}
          </h2>
          <SkillLinks
            skills={experience.skills}
            onOpenSkill={onOpenSkill}
            lang={lang}
          />
        </section>
      ) : null}
      <NeighbourNav
        label={t.others}
        previous={experience.previous}
        next={experience.next}
        onOpen={openNeighbour}
        lang={lang}
      />
    </article>
  );
}
