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
  modeComplet: string;
  options: string;
  offer: string;
  offerRecommended: string;
  offerModest: string;
  noWebGpu: string;
  loading: string;
  loadingLabel: string;
  loaded: string;
  fallback: string;
  deleteModel: string;
  deleted: string;
  refusal: string;
  contactLink: string;
  absent: string;
  papotageMention: string;
  papotageRejected: string;
  backToCv: string;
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
    modeComplet: "Mode Complet",
    options: "Options de Gally",
    offer: "Activer le mode complet (980 Mo, reste dans votre navigateur)",
    offerRecommended:
      "Ta machine peut le porter : je saurai aussi trier les questions que je ne comprends pas, et papoter.",
    offerModest:
      "Ta machine risque de peiner à le faire tourner. Le Mode Simple suffit pour explorer le CV.",
    noWebGpu:
      "Ton navigateur n'a pas WebGPU : je reste en Mode Simple, qui répond à toutes les questions sur le parcours.",
    loading: "Gally télécharge son cerveau…",
    loadingLabel: "Chargement du Mode Complet",
    loaded:
      "Mode Complet prêt ! Rien ne quitte ton navigateur, même pas mes ronrons.",
    fallback:
      "Ta machine n'a pas réussi à charger le Mode Complet. Je reviens au Mode Simple.",
    deleteModel: "Supprimer le modèle de mon navigateur",
    deleted: "Modèle supprimé. Je suis revenue au Mode Simple.",
    refusal:
      "Ça, c'est une question pour Alexandra elle-même : je ne suis qu'une chatte. Écris-lui !",
    contactLink: "Contacter Alexandra",
    absent: "Le CV n'en parle pas. Voici tout ce qu'il dit sur le sujet.",
    papotageMention: "Gally papote — ceci ne vient pas du CV",
    papotageRejected:
      "Mrrr… j'ai perdu le fil de ma pelote. Parlons plutôt du parcours d'Alexandra !",
    backToCv:
      "Pour le sérieux, demande-moi plutôt ses projets, ses compétences ou son parcours.",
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
    modeComplet: "Full Mode",
    options: "Gally's options",
    offer: "Turn on Full Mode (980 MB, stays in your browser)",
    offerRecommended:
      "Your computer can handle it: I'll also sort the questions I don't understand, and chat.",
    offerModest:
      "Your computer may struggle to run it. Simple Mode is enough to explore the CV.",
    noWebGpu:
      "Your browser has no WebGPU: I'm staying in Simple Mode, which answers every question about the career.",
    loading: "Gally is downloading her brain…",
    loadingLabel: "Loading Full Mode",
    loaded:
      "Full Mode is ready! Nothing leaves your browser, not even my purrs.",
    fallback:
      "Your computer couldn't load Full Mode. I'm going back to Simple Mode.",
    deleteModel: "Delete the model from my browser",
    deleted: "Model deleted. I'm back in Simple Mode.",
    refusal:
      "That's a question for Alexandra herself: I'm only a cat. Write to her!",
    contactLink: "Contact Alexandra",
    absent:
      "The CV doesn't mention that. Here is everything it says on the topic.",
    papotageMention: "Gally is chatting — this is not from the CV",
    papotageRejected:
      "Mrrr… I lost the end of my ball of yarn. Let's talk about Alexandra's career instead!",
    backToCv:
      "For serious matters, ask me about her projects, skills or career.",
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
