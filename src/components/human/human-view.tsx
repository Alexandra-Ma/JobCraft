import type { Problem } from "@/api/problem";
import type { Contact } from "@/api/resources/contact";
import type { EducationList } from "@/api/resources/education";
import type {
  ExperienceDetail,
  ExperienceList,
} from "@/api/resources/experiences";
import type { Profile } from "@/api/resources/profile";
import type { ProjectDetail, ProjectList } from "@/api/resources/projects";
import type { Resume } from "@/api/resources/resume";
import type { SkillDetail, SkillList } from "@/api/resources/skills";
import type { Lang } from "@/assistant/router";
import type { ParameterValues } from "@/lib/routes";
import { CodeView } from "../code-view";
import { PortfolioAbout } from "../portfolio/portfolio-about";
import { ContactView } from "./contact-view";
import { EducationView } from "./education-view";
import { ExperiencesView, ExperienceView } from "./experiences-view";
import { ProblemView } from "./problem-view";
import { ProfileView } from "./profile-view";
import { ProjectsView, ProjectView } from "./projects-view";
import { ResumeView } from "./resume-view";
import { SkillsView, SkillView } from "./skills-view";

type Navigate = (path: string, values?: ParameterValues) => void;

/** Les Routes qui ont un Rendu Humain ; les autres n'en proposent pas. */
export const humanRoutes: ReadonlySet<string> = new Set([
  "/profile",
  "/experiences",
  "/experiences/{id}",
  "/skills",
  "/skills/{id}",
  "/education",
  "/projects",
  "/projects/{id}",
  "/contact",
  "/resume",
]);

/**
 * Rendu Humain d'une réponse JSON de l'API, choisi d'après la Route appelée.
 * Il n'a accès qu'à ce que l'API a renvoyé.
 */
export function HumanView({
  route,
  status,
  data,
  raw,
  availableRoutes,
  navigate,
  portfolio = false,
  lang = "fr",
}: {
  route: string;
  status: number;
  data: unknown;
  raw: string;
  availableRoutes: string[];
  navigate: Navigate;
  /** En Habillage Portfolio, certaines vues laissent à la bannière ce qu'elle montre déjà. */
  portfolio?: boolean;
  /** La langue des libellés propres au Portfolio. */
  lang?: Lang;
}) {
  // Le Rendu Humain ne met en forme qu'une réponse JSON ; sinon, la réponse brute.
  if (data === null || typeof data !== "object") {
    return <CodeView code={raw} lang="json" />;
  }

  if (status >= 400) {
    return (
      <ProblemView
        problem={data as Problem}
        raw={raw}
        availableRoutes={availableRoutes}
        navigate={navigate}
      />
    );
  }

  const action = (path: string, label: string) =>
    availableRoutes.includes(path)
      ? { label, onSelect: () => navigate(path) }
      : undefined;

  const openSkill = (id: string) => navigate("/skills/{id}", { id });
  const openExperience = (id: string) => navigate("/experiences/{id}", { id });
  const openProject = (id: string) => navigate("/projects/{id}", { id });

  switch (route) {
    case "/profile":
      return portfolio ? (
        <PortfolioAbout
          profile={data as Profile}
          lang={lang}
          onOpenExperience={openExperience}
          onOpenProject={(id) => navigate("/projects/{id}", { id })}
        />
      ) : (
        <ProfileView
          profile={data as Profile}
          primary={action("/resume", "Imprimer / enregistrer en PDF")}
          secondary={action("/contact", "Me contacter")}
        />
      );
    case "/experiences":
      return (
        <ExperiencesView
          list={data as ExperienceList}
          onOpen={openExperience}
          onOpenSkill={openSkill}
          onFilter={
            portfolio
              ? (domain) =>
                  navigate("/experiences", domain ? { domain } : undefined)
              : undefined
          }
        />
      );
    case "/experiences/{id}":
      return (
        <ExperienceView
          experience={data as ExperienceDetail}
          onBack={() => navigate("/experiences")}
          onOpen={openExperience}
          onOpenSkill={openSkill}
        />
      );
    case "/projects":
      return <ProjectsView list={data as ProjectList} onOpen={openProject} />;
    case "/projects/{id}":
      return (
        <ProjectView
          project={data as ProjectDetail}
          onBack={() => navigate("/projects")}
          onOpen={openProject}
          onOpenSkill={openSkill}
          onOpenExperience={openExperience}
        />
      );
    case "/resume":
      return <ResumeView resume={data as Resume} />;
    case "/education":
      return <EducationView list={data as EducationList} />;
    case "/contact":
      return <ContactView contact={data as Contact} />;
    case "/skills":
      return <SkillsView list={data as SkillList} onOpen={openSkill} />;
    case "/skills/{id}":
      return (
        <SkillView
          skill={data as SkillDetail}
          onBack={() => navigate("/skills")}
          onOpenExperience={openExperience}
          onOpenProject={openProject}
        />
      );
    default:
      return (
        <div className="flex flex-col gap-4">
          <p className="m-0 text-muted">
            Cette Route n'a pas de Rendu Humain : voici sa réponse telle quelle.
          </p>
          <CodeView code={raw} lang="json" />
        </div>
      );
  }
}
