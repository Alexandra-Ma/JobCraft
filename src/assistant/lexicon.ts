import type { ExperienceList } from "@/api/resources/experiences";
import type { ProjectList } from "@/api/resources/projects";
import type { SkillList } from "@/api/resources/skills";

export type EntityKind =
  | "skill"
  | "category"
  | "experience"
  | "project"
  | "domain";

/** Une entité du Corpus que l'Assistant sait repérer dans une question. */
export type Entity = { kind: EntityKind; id: string; label: string };

type Entry = Entity & { term: string };

/** Le Lexique : les termes à repérer, le plus long d'abord (« react native » avant « react »). */
export type Lexicon = Entry[];

/** Les réponses de l'API dont le Lexique est construit : il n'a pas d'autre accès au Corpus. */
export type LexiconSources = {
  skills: SkillList;
  skillsEn: SkillList;
  experiences: ExperienceList;
  projects: ProjectList;
};

/** Minuscules, sans accents ni ponctuation (sauf `.`, `+`, `#` des noms de technologies). */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9.+#]+/g, " ")
    .trim();
}

/** Mots trop communs pour désigner un Projet à eux seuls. */
const commonWords = new Set([
  "pour",
  "dans",
  "avec",
  "site",
  "sites",
  "nouvelle",
  "application",
  "projet",
]);

/** Les domaines des Expériences, tels qu'un visiteur les nomme. */
const domainTerms: Record<string, string[]> = {
  tech: ["tech", "technique"],
  "real-estate": ["immobilier", "real estate"],
  legal: ["juridique", "droit", "legal"],
  retail: ["commerce", "vente", "retail"],
  admin: ["administratif", "administrative", "admin"],
  industry: ["industrie", "industry", "usine"],
};

export function buildLexicon(sources: LexiconSources): Lexicon {
  const entries: Entry[] = [];
  const add = (term: string, entity: Entity) => {
    const folded = fold(term);
    if (folded.length >= 2) entries.push({ ...entity, term: folded });
  };

  for (const skill of [...sources.skills.data, ...sources.skillsEn.data]) {
    const entity = { kind: "skill" as const, id: skill.id, label: skill.label };
    add(skill.label, entity);
    // « JavaScript (ES6+) » se dit aussi « JavaScript ».
    add(skill.label.replace(/\s*\(.*\)/, ""), entity);
    add(skill.id.replace(/-/g, " "), entity);
  }

  // A Skill category, by its labels in both languages and its synonyms (« front »).
  for (const category of [
    ...sources.skills.categories,
    ...sources.skillsEn.categories,
  ]) {
    const entity = {
      kind: "category" as const,
      id: category.id,
      label: category.label,
    };
    for (const term of [category.label, ...category.aliases]) add(term, entity);
  }

  for (const experience of sources.experiences.data) {
    const entity = {
      kind: "experience" as const,
      id: experience.id,
      label: experience.employer.name,
    };
    // « Agence du Soleil / Société Catalane de Gestion », « GDD – Keller Williams ».
    for (const part of experience.employer.name.split(/\s+[/–-]\s+/)) {
      add(part, entity);
    }
  }

  // Un Projet se reconnaît aux mots de son titre qu'aucun autre Projet ne partage.
  const words = (title: string) =>
    fold(title)
      .split(" ")
      .filter((word) => word.length >= 5 && !commonWords.has(word));
  const counts = new Map<string, number>();
  for (const project of sources.projects.data) {
    for (const word of new Set(words(project.title))) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  for (const project of sources.projects.data) {
    const entity = {
      kind: "project" as const,
      id: project.id,
      label: project.title,
    };
    for (const word of words(project.title)) {
      if (counts.get(word) === 1) add(word, entity);
    }
  }

  for (const [id, terms] of Object.entries(domainTerms)) {
    for (const term of terms) add(term, { kind: "domain", id, label: id });
  }

  return entries.sort((a, b) => b.term.length - a.term.length);
}

const escapeTerm = (term: string) => term.replace(/[.+#]/g, "\\$&");

/** Les entités citées dans la question, chacune une seule fois. */
export function findEntities(question: string, lexicon: Lexicon): Entity[] {
  let text = ` ${fold(question)} `;
  const found: Entity[] = [];
  for (const entry of lexicon) {
    // Un pluriel en « s » désigne la même entité.
    const pattern = new RegExp(`(^|\\s)${escapeTerm(entry.term)}s?(?=\\s|$)`);
    if (!pattern.test(text)) continue;
    if (!found.some((f) => f.kind === entry.kind && f.id === entry.id)) {
      found.push({ kind: entry.kind, id: entry.id, label: entry.label });
    }
    // Un terme reconnu n'est plus disponible pour un terme plus court.
    text = text.replace(pattern, " ");
  }
  return found;
}
