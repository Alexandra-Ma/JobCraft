import type { Problem } from "@/api/problem";
import type { Profile } from "@/api/resources/profile";
import { CodeView } from "../code-view";
import { ProblemView } from "./problem-view";
import { ProfileView } from "./profile-view";

type Navigate = (path: string) => void;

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
}: {
  route: string;
  status: number;
  data: unknown;
  raw: string;
  availableRoutes: string[];
  navigate: Navigate;
}) {
  if (status >= 400) {
    return <ProblemView problem={data as Problem} raw={raw} />;
  }

  const action = (path: string, label: string) =>
    availableRoutes.includes(path)
      ? { label, onSelect: () => navigate(path) }
      : undefined;

  switch (route) {
    case "/profile":
      return (
        <ProfileView
          profile={data as Profile}
          primary={action("/resume", "Imprimer / enregistrer en PDF")}
          secondary={action("/contact", "Me contacter")}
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
