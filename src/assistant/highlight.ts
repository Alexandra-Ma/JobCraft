import type { SkillDetail } from "@/api/resources/skills";
import { fold } from "./lexicon";
import type { AssistantView } from "./router";

/**
 * Un Fait est identifié par l'identifiant de son entité et son chemin dans celle-ci :
 * `react/experiences/elloha`, `contact/email`, `ce-site/contribution`.
 */
export type FactId = string;

/** L'ancre HTML d'un Fait dans le Rendu Humain. */
export function factAnchor(fact: FactId): string {
  return `fait-${fact.replace(/\//g, "-")}`;
}

const asks = (question: string, words: string[]) => {
  const text = fold(question);
  return words.some((word) => new RegExp(`(^|\\s)${word}(?=\\s|$)`).test(text));
};

/**
 * Les Faits qui répondent à la question, d'après des règles par Route.
 * Hors de ces règles, la page entière répond : rien n'est surligné.
 */
export function factsToHighlight(
  view: AssistantView,
  data: unknown,
  question: string,
): FactId[] {
  switch (view.route) {
    case "/skills/{id}": {
      // La preuve d'une Compétence : les Expériences et Projets qui la mettent en œuvre.
      const skill = data as SkillDetail;
      return [
        ...skill.experiences.map((e) => `${skill.id}/experiences/${e.id}`),
        ...skill.projects.map((p) => `${skill.id}/projects/${p.id}`),
      ];
    }
    case "/contact":
      return asks(question, ["mail", "e mail", "email", "adresse", "address"])
        ? ["contact/email"]
        : [];
    case "/projects/{id}": {
      const id = view.values.id;
      return asks(question, [
        "personnellement",
        "role",
        "contribution",
        "toi",
        "you",
        "your role",
      ])
        ? [`${id}/role`, `${id}/contribution`]
        : [];
    }
    default:
      return [];
  }
}
