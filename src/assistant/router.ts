import type { ParameterValues } from "@/lib/routes";
import { type Entity, findEntities, fold, type Lexicon } from "./lexicon";

export type Lang = "fr" | "en";

/** La vue vers laquelle l'Assistant fait naviguer l'Aperçu : une Route et ses paramètres. */
export type AssistantView = { route: string; values: ParameterValues };

export type Routing = {
  lang: Lang;
  entities: Entity[];
  /** `null` : le code ne sait pas router cette question. */
  view: AssistantView | null;
};

const englishWords =
  /\b(the|you|your|what|where|did|do|does|have|show|me|which|how|why|is|are|with|for|know|tell|about|work|worked|build|built|any)\b/g;
const frenchWords =
  /\b(le|la|les|tu|tes|ton|ta|de|des|du|est|as|es|quel|quelle|quels|ou|pourquoi|comment|montre|moi|avec|pour|chez|un|une|et|en)\b/g;

/** La langue de la question, d'après ses mots les plus fréquents ; le français par défaut. */
export function detectLang(question: string): Lang {
  const text = fold(question);
  const en = text.match(englishWords)?.length ?? 0;
  const fr = text.match(frenchWords)?.length ?? 0;
  return en > fr ? "en" : "fr";
}

const has = (text: string, words: string[]) =>
  words.some((word) => new RegExp(`(^|\\s)${word}(?=\\s|$)`).test(text));

/** Les mots qui désignent une rubrique du CV (en expressions régulières, sans accents). */
const rubrics = {
  projects: ["projets?", "projects?", "realisations?", "portfolio"],
  experiences: [
    "experiences?",
    "parcours",
    "postes?",
    "emplois?",
    "carriere",
    "jobs?",
    "career",
    "worked",
  ],
  skills: [
    "competences?",
    "skills?",
    "technos?",
    "technologies",
    "stack",
    "langues",
    "languages",
  ],
  education: [
    "formations?",
    "diplomes?",
    "etudes",
    "education",
    "degree",
    "studies",
    "ecole",
  ],
  contact: [
    "contact",
    "contacter",
    "joindre",
    "mail",
    "e mail",
    "email",
    "adresse",
    "linkedin",
    "gitlab",
    "reach",
  ],
  resume: ["cv", "resume", "complet"],
  profile: [
    "qui es tu",
    "presente toi",
    "who are you",
    "about you",
    "profil",
    "profile",
  ],
};

const statuses: Record<string, string[]> = {
  live: ["en ligne", "online", "live", "deployes?"],
  "in-progress": ["en cours", "in progress"],
  delivered: ["livres?", "delivered"],
};

const categories: Record<string, string[]> = {
  frontend: ["front", "frontend", "front end"],
  backend: ["back", "backend", "back end"],
  tooling: ["outils", "outillage", "tooling", "tools"],
  language: ["langues", "languages"],
  business: ["metiers?", "business"],
};

const pick = (text: string, table: Record<string, string[]>) =>
  Object.entries(table).find(([, words]) => has(text, words))?.[0];

/**
 * Traduit une question en vue, sans modèle : les entités du Lexique d'abord,
 * de la plus précise à la plus large, puis les mots qui désignent une rubrique.
 */
export function routeQuestion(question: string, lexicon: Lexicon): Routing {
  const lang = detectLang(question);
  const entities = findEntities(question, lexicon);
  return { lang, entities, view: viewFor(fold(question), entities) };
}

function viewFor(text: string, entities: Entity[]): AssistantView | null {
  const first = (kind: Entity["kind"]) => entities.find((e) => e.kind === kind);
  const project = first("project");
  const experience = first("experience");
  const skill = first("skill");
  const domain = first("domain");

  if (project) return { route: "/projects/{id}", values: { id: project.id } };
  if (experience) {
    return { route: "/experiences/{id}", values: { id: experience.id } };
  }
  if (skill && has(text, rubrics.projects)) {
    return { route: "/projects", values: { skill: skill.id } };
  }
  if (skill && has(text, rubrics.experiences)) {
    return { route: "/experiences", values: { skill: skill.id } };
  }
  if (skill) return { route: "/skills/{id}", values: { id: skill.id } };
  if (domain) return { route: "/experiences", values: { domain: domain.id } };

  if (has(text, rubrics.profile)) return { route: "/profile", values: {} };
  if (has(text, rubrics.contact)) return { route: "/contact", values: {} };
  if (has(text, rubrics.education)) return { route: "/education", values: {} };
  if (has(text, rubrics.projects)) {
    const status = pick(text, statuses);
    return { route: "/projects", values: status ? { status } : {} };
  }
  if (has(text, rubrics.skills)) {
    const category = pick(text, categories);
    return { route: "/skills", values: category ? { category } : {} };
  }
  if (has(text, rubrics.resume)) return { route: "/resume", values: {} };
  if (has(text, rubrics.experiences)) {
    return { route: "/experiences", values: {} };
  }
  return null;
}
