import type { Lang } from "@/api/lang";
import type { Skill, SkillDetail, SkillList } from "@/api/resources/skills";
import { Fait } from "./fait";
import { SkillBadge } from "./skill-icons";

export const categoryLabels: Record<Lang, Record<Skill["category"], string>> = {
  fr: {
    frontend: "Frontend",
    backend: "Backend",
    tooling: "Outillage",
    language: "Langues",
    business: "Métier",
  },
  en: {
    frontend: "Frontend",
    backend: "Backend",
    tooling: "Tooling",
    language: "Languages",
    business: "Business",
  },
};

const texts = {
  fr: {
    title: "Compétences",
    back: "← Toutes les compétences",
    level: "Niveau",
    usedIn: "Mise en œuvre",
    noExperience: "Aucune Expérience ne la cite pour l'instant.",
    projects: "Projets",
    project: "Projet",
  },
  en: {
    title: "Skills",
    back: "← All skills",
    level: "Level",
    usedIn: "Put into practice",
    noExperience: "No Experience mentions it yet.",
    projects: "Projects",
    project: "Project",
  },
} as const;

const categoryGlyphs: Record<Skill["category"], string> = {
  frontend: "</>",
  backend: "{ }",
  tooling: ">_",
  language: "Aa",
  business: "§",
};

function SkillChip({
  skill,
  onOpen,
}: {
  skill: Skill;
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(skill.id)}
        className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-full bg-surface py-0 pr-3.5 pl-[5px] text-[15px] font-medium text-ink shadow-[0_0_0_1px_var(--line-soft)] hover:shadow-[0_0_0_1px_var(--accent)]"
      >
        <SkillBadge id={skill.id} label={skill.label} />
        {skill.label}
        {skill.level ? (
          <span className="ml-0.5 rounded-full bg-neutral px-2 py-0.5 font-mono text-xs text-badge-ink">
            {skill.level}
          </span>
        ) : null}
      </button>
    </li>
  );
}

export function SkillsView({
  list,
  onOpen,
  lang,
}: {
  list: SkillList;
  onOpen: (id: string) => void;
  lang: Lang;
}) {
  const groups = Object.entries(categoryLabels[lang])
    .map(([category, label]) => ({
      category,
      label,
      skills: list.data.filter((skill) => skill.category === category),
    }))
    .filter((group) => group.skills.length > 0);

  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none">
      <h1 className="m-0 text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-[44px] portfolio:text-[clamp(2.375rem,1.7rem+2.6vw,4.5rem)] portfolio:leading-none portfolio:font-extrabold portfolio:tracking-[-0.045em]">
        {texts[lang].title}
      </h1>

      <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((group, index) => (
          <section
            key={group.category}
            aria-labelledby={`skills-${group.category}`}
            className={`flex flex-col gap-[18px] rounded-[20px] p-7 ${
              index === 0 ? "bg-accent-soft" : "bg-page"
            }`}
          >
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className={`inline-flex size-11 items-center justify-center rounded-xl font-mono text-[15px] font-medium ${
                  index === 0 ? "bg-brand text-white" : "bg-ink text-page"
                }`}
              >
                {categoryGlyphs[group.category as Skill["category"]]}
              </span>
              <h2
                id={`skills-${group.category}`}
                className="m-0 text-xl font-bold portfolio:text-[clamp(1.625rem,1.3rem+1.2vw,2.25rem)] portfolio:leading-[1.1] portfolio:font-extrabold portfolio:tracking-[-0.03em]"
              >
                {group.label}
              </h2>
            </div>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {group.skills.map((skill) => (
                <SkillChip key={skill.id} skill={skill} onOpen={onOpen} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </article>
  );
}

export function SkillView({
  skill,
  onBack,
  onOpenExperience,
  onOpenProject,
  lang,
}: {
  skill: SkillDetail;
  onBack: () => void;
  onOpenExperience: (id: string) => void;
  onOpenProject: (id: string) => void;
  lang: Lang;
}) {
  const t = texts[lang];
  return (
    <article className="flex flex-col gap-6 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none">
      <button
        type="button"
        onClick={onBack}
        className="w-fit cursor-pointer text-sm font-medium text-accent hover:text-accent-hover"
      >
        {t.back}
      </button>
      <div className="flex flex-wrap items-center gap-5">
        <SkillBadge id={skill.id} label={skill.label} size={64} />
        <div>
          <p className="m-0 text-sm font-medium text-accent">
            {categoryLabels[lang][skill.category]}
          </p>
          <h1 className="m-0 mt-1 text-4xl leading-tight font-bold tracking-[-0.03em]">
            {skill.label}
          </h1>
        </div>
        {skill.level ? (
          <span className="rounded-full bg-neutral px-3 py-1 font-mono text-sm text-badge-ink">
            {t.level} {skill.level}
          </span>
        ) : null}
      </div>
      <section
        aria-labelledby="skill-experiences"
        className="flex flex-col gap-3"
      >
        <h2 id="skill-experiences" className="m-0 text-lg font-semibold">
          {t.usedIn}
        </h2>
        {skill.experiences.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {skill.experiences.map((experience) => (
              <Fait
                key={experience.id}
                as="li"
                id={`${skill.id}/experiences/${experience.id}`}
              >
                <button
                  type="button"
                  onClick={() => onOpenExperience(experience.id)}
                  className="flex w-full cursor-pointer flex-wrap items-baseline gap-x-3 rounded-xl bg-page px-4 py-3 text-left hover:text-accent"
                >
                  <span className="font-semibold">{experience.title}</span>
                  <span className="text-sm text-muted">
                    {experience.employer}
                  </span>
                </button>
              </Fait>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-muted">{t.noExperience}</p>
        )}
        {skill.projects.length > 0 ? (
          <ul
            aria-label={t.projects}
            className="m-0 flex list-none flex-col gap-1 p-0"
          >
            {skill.projects.map((project) => (
              <Fait
                key={project.id}
                as="li"
                id={`${skill.id}/projects/${project.id}`}
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="flex w-full cursor-pointer flex-wrap items-baseline gap-x-3 rounded-xl bg-page px-4 py-3 text-left hover:text-accent"
                >
                  <span className="font-semibold">{project.title}</span>
                  <span className="text-sm text-muted">{t.project}</span>
                </button>
              </Fait>
            ))}
          </ul>
        ) : null}
      </section>
    </article>
  );
}
