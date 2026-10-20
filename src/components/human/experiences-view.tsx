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

export const domainLabels: Record<Experience["domain"], string> = {
  tech: "Tech",
  legal: "Juridique",
  "real-estate": "Immobilier",
  admin: "Administratif",
  retail: "Commerce",
  industry: "Industrie",
};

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
}: {
  skills: Experience["skills"];
  onOpenSkill: OpenSkill;
}) {
  if (skills.length === 0) return null;
  return (
    <ul
      aria-label="Compétences"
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
}: {
  experience: Experience;
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
}) {
  return (
    <li className="flex flex-col gap-4 rounded-[20px] bg-page p-6 sm:flex-row sm:gap-5">
      <EmployerLogo employer={experience.employer} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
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
            {formatPeriod(experience.period)}
          </p>
        </div>
        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed text-body marker:text-muted">
          {experience.missions.map((mission) => (
            <li key={mission}>{mission}</li>
          ))}
        </ul>
        <SkillLinks skills={experience.skills} onOpenSkill={onOpenSkill} />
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
}: {
  id: string;
  title: string;
  experiences: Experience[];
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
}) {
  if (experiences.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="m-0 text-xl font-bold">
        {title}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {experiences.map((experience) => (
          <DetailedItem
            key={experience.id}
            experience={experience}
            onOpen={onOpen}
            onOpenSkill={onOpenSkill}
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
export function ExperiencesView({
  list,
  onOpen,
  onOpenSkill,
}: {
  list: ExperienceList;
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
}) {
  const explicit = Boolean(list.meta.domain);
  const main = list.data.filter(
    (experience) => explicit || experience.domain === "tech",
  );
  const before = list.data.filter(
    (experience) => !explicit && experience.domain !== "tech",
  );

  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14">
      <h1 className="m-0 text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-[44px]">
        Parcours
      </h1>

      <ExperienceSection
        id="experiences-main"
        title={
          explicit && list.meta.domain
            ? domainLabels[list.meta.domain]
            : "Développement"
        }
        experiences={main}
        onOpen={onOpen}
        onOpenSkill={onOpenSkill}
      />
      <ExperienceSection
        id="experiences-before"
        title="Avant le code"
        experiences={before}
        onOpen={onOpen}
        onOpenSkill={onOpenSkill}
      />

      {list.data.length === 0 ? (
        <p className="m-0 text-muted">
          Aucune Expérience ne correspond à ces filtres.
        </p>
      ) : null}
    </article>
  );
}

export function ExperienceView({
  experience,
  onBack,
  onOpen,
  onOpenSkill,
}: {
  experience: ExperienceDetail;
  onBack: () => void;
  onOpen: OpenExperience;
  onOpenSkill: OpenSkill;
}) {
  const { article, heading, openNeighbour } = useNeighbourNavigation(
    experience.id,
    onOpen,
  );

  return (
    <article
      ref={article}
      className="flex scroll-mt-4 flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14"
    >
      <button
        type="button"
        onClick={onBack}
        className="w-fit cursor-pointer text-sm font-medium text-accent hover:text-accent-hover"
      >
        ← Tout le parcours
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
            {formatPeriod(experience.period)} ·{" "}
            {domainLabels[experience.domain]}
          </p>
        </div>
      </div>
      {experience.context ? (
        <p className="m-0 text-lg text-body">{experience.context}</p>
      ) : null}
      <section aria-labelledby="experience-missions">
        <h2 id="experience-missions" className="m-0 mb-3 text-lg font-semibold">
          Missions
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
            Compétences mobilisées
          </h2>
          <SkillLinks skills={experience.skills} onOpenSkill={onOpenSkill} />
        </section>
      ) : null}
      <NeighbourNav
        label="Autres expériences"
        previous={experience.previous}
        next={experience.next}
        onOpen={openNeighbour}
      />
    </article>
  );
}
