import type { Entity } from "./lexicon";
import type { AssistantView, Lang } from "./router";

/*
 * Les textes fixes de Gally. BROUILLONS : Alexandra les réécrit (ticket 03).
 * Tout ce que Gally dit du parcours est ici : elle ne rédige rien d'autre.
 */

type Texts = {
  greeting: string;
  waking: string;
  wakeFailed: string;
  placeholder: string;
  send: string;
  examplesTitle: string;
  examples: string[];
  unrouted: string;
  frenchFacts: string;
  seeHuman: string;
  goToFact: string;
  highlighted: string;
  mode: string;
  close: string;
  expand: string;
  open: string;
  called: string;
};

export const texts: Record<Lang, Texts> = {
  fr: {
    greeting:
      "Miaou ! Je suis Gally. Pose-moi une question sur le parcours d'Alexandra : je t'emmène sur la bonne page.",
    waking: "Gally s'étire…",
    wakeFailed: "Gally n'arrive pas à se réveiller. Réessaie dans un instant.",
    placeholder: "Ta question…",
    send: "Demander",
    examplesTitle: "Par exemple",
    examples: [
      "Où as-tu utilisé React ?",
      "Tes projets en ligne",
      "Ton expérience dans l'immobilier",
      "Comment te contacter ?",
    ],
    unrouted:
      "Hmm… je ne sais pas encore répondre à ça. Essaie plutôt une de ces questions :",
    frenchFacts: "",
    seeHuman: "Voir en Rendu Humain",
    goToFact: "Aller au Fait mis en avant",
    highlighted: "Je t'ai surligné ce qui répond à ta question.",
    mode: "Mode Simple",
    close: "Fermer Gally",
    expand: "Rouvrir la fenêtre",
    open: "Ouvrir Gally, l'Assistant",
    called: "Appel effectué",
  },
  en: {
    greeting:
      "Meow! I'm Gally. Ask me about Alexandra's career: I'll take you to the right page.",
    waking: "Gally is stretching…",
    wakeFailed: "Gally can't wake up. Try again in a moment.",
    placeholder: "Your question…",
    send: "Ask",
    examplesTitle: "For example",
    examples: [
      "Where did you use React?",
      "Your live projects",
      "Your real estate experience",
      "How can I reach you?",
    ],
    unrouted: "Hmm… I can't answer that yet. Try one of these instead:",
    frenchFacts: "The facts are shown in French, the language of the CV.",
    seeHuman: "See the Human Rendu",
    goToFact: "Go to the highlighted fact",
    highlighted: "I highlighted what answers your question.",
    mode: "Simple Mode",
    close: "Close Gally",
    expand: "Reopen the window",
    open: "Open Gally, the Assistant",
    called: "Call made",
  },
};

const domains: Record<Lang, Record<string, string>> = {
  fr: {
    tech: "de la tech",
    "real-estate": "de l'immobilier",
    legal: "du juridique",
    retail: "du commerce",
    admin: "de l'administratif",
    industry: "de l'industrie",
  },
  en: {
    tech: "in tech",
    "real-estate": "in real estate",
    legal: "in legal",
    retail: "in retail",
    admin: "in administration",
    industry: "in industry",
  },
};

const statuses: Record<Lang, Record<string, string>> = {
  fr: { live: "en ligne", "in-progress": "en cours", delivered: "livrés" },
  en: { live: "live", "in-progress": "in progress", delivered: "delivered" },
};

const categories: Record<Lang, Record<string, string>> = {
  fr: {
    frontend: "frontend",
    backend: "backend",
    tooling: "d'outillage",
    language: "en langues",
    business: "métier",
  },
  en: {
    frontend: "frontend",
    backend: "backend",
    tooling: "tooling",
    language: "language",
    business: "business",
  },
};

/** La phrase fixe qui accompagne une navigation de Gally. */
export function answerFor(
  view: AssistantView,
  entities: Entity[],
  lang: Lang,
): string {
  const label = (kind: Entity["kind"]) =>
    entities.find((e) => e.kind === kind)?.label ?? "";
  const { skill, domain, status, category } = view.values;
  const fr = lang === "fr";

  switch (view.route) {
    case "/projects/{id}":
      return fr
        ? `Voici le Projet « ${label("project")} ».`
        : `Here is the “${label("project")}” project.`;
    case "/experiences/{id}":
      return fr
        ? `Voici son Expérience chez ${label("experience")}.`
        : `Here is her experience at ${label("experience")}.`;
    case "/skills/{id}":
      return fr
        ? `Voici où Alexandra a mis en œuvre ${label("skill")}.`
        : `Here is where Alexandra used ${label("skill")}.`;
    case "/experiences":
      if (skill) {
        return fr
          ? `Voici les Expériences où elle a utilisé ${label("skill")}.`
          : `Here are the experiences where she used ${label("skill")}.`;
      }
      if (domain) {
        return fr
          ? `Voici ses Expériences ${domains.fr[domain]}.`
          : `Here is her experience ${domains.en[domain]}.`;
      }
      return fr ? "Voici tout son parcours." : "Here is her whole career.";
    case "/projects":
      if (skill) {
        return fr
          ? `Voici les Projets qui utilisent ${label("skill")}.`
          : `Here are the projects that use ${label("skill")}.`;
      }
      if (status) {
        return fr
          ? `Voici ses Projets ${statuses.fr[status]}.`
          : `Here are her ${statuses.en[status]} projects.`;
      }
      return fr ? "Voici ses Projets." : "Here are her projects.";
    case "/skills":
      if (category) {
        return fr
          ? `Voici ses Compétences ${categories.fr[category]}.`
          : `Here are her ${categories.en[category]} skills.`;
      }
      return fr ? "Voici ses Compétences." : "Here are her skills.";
    case "/education":
      return fr ? "Voici sa formation." : "Here is her education.";
    case "/contact":
      return fr
        ? "Voici comment contacter Alexandra."
        : "Here is how to reach Alexandra.";
    case "/resume":
      return fr ? "Voici le CV complet." : "Here is the full CV.";
    case "/profile":
      return fr ? "Voici qui est Alexandra." : "Here is who Alexandra is.";
    default:
      return fr ? "Voici ce que dit le CV." : "Here is what the CV says.";
  }
}
