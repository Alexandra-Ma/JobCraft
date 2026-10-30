import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Corpus } from "@/corpus/schema";
import type { Cible } from "./cv";
import { listFacts } from "./facts";

/** What the Provider receives besides the rules: the Cible and the Corpus, by Faits. */
export const promptContentSchema = z.object({
  cible: z.object({
    title: z.string(),
    keywords: z.array(z.string()),
    company: z.string().optional(),
  }),
  facts: z.array(z.object({ path: z.string(), text: z.string() })),
  experiences: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      titleVariants: z.array(z.string()),
      employer: z.string(),
      start: z.string(),
      end: z.string().optional(),
      missions: z.array(z.string()).describe("Paths of its missions"),
    }),
  ),
  skills: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      aliases: z.array(z.string()),
      languages: z.boolean().describe("A language, with a CEFR level"),
    }),
  ),
  education: z.array(z.object({ id: z.string(), title: z.string() })),
});

export type PromptContent = z.infer<typeof promptContentSchema>;

let rules: string | undefined;

/** The ATS rules validated by Alexandra: the system prompt (`docs/regles-ats.md`). */
export function atsRules(): string {
  rules ??= readFileSync(join(process.cwd(), "docs", "regles-ats.md"), "utf8");
  return rules;
}

const task = `
## Ta tâche
Tu reçois une Cible (le poste visé, ses mots-clés, parfois l'entreprise) et le Corpus d'Alexandra, découpé en Faits : chaque Fait a un chemin (\`experiences/elloha/missions/2\`) et un texte.
Propose le CV en JSON, au format demandé :
- \`title\` : l'intitulé du CV, pris dans le Corpus (l'intitulé d'une Expérience ou l'une de ses variantes).
- \`summary\` : le Profil, en deux ou trois phrases, avec les chemins des Faits qui le justifient.
- \`experiences\` : les Expériences retenues, par identifiant, avec leur intitulé (celui du Corpus ou une variante) et leurs puces ; chaque puce cite les chemins des Faits dont elle vient.
- \`skills\` : les identifiants des Compétences à lister, langues comprises ; \`education\` : les identifiants des Formations.
- \`keywords\` : chaque mot-clé de la Cible, avec les chemins des Faits qui le couvrent ; aucun chemin s'il n'est pas couvert (c'est un Écart).
`;

/** The system prompt and the content of a generation. */
export function buildPrompt(
  corpus: Corpus,
  cible: Cible,
): { system: string; content: string } {
  const languages = new Set(
    corpus.skillCategories
      .filter((category) => category.nature === "languages")
      .map((category) => category.id),
  );
  const content: PromptContent = {
    cible: {
      title: cible.title,
      keywords: cible.keywords,
      ...(cible.company ? { company: cible.company } : {}),
    },
    facts: listFacts(corpus),
    experiences: corpus.experiences.map((experience) => ({
      id: experience.id,
      title: experience.title.fr,
      titleVariants: (experience.titleVariants ?? []).map((v) => v.fr),
      employer: experience.employer.name,
      start: experience.period.start,
      ...(experience.period.end ? { end: experience.period.end } : {}),
      missions: experience.missions.map(
        (_, index) => `experiences/${experience.id}/missions/${index}`,
      ),
    })),
    skills: corpus.skills.map((skill) => ({
      id: skill.id,
      label: skill.label.fr,
      aliases: skill.aliases ?? [],
      languages: languages.has(skill.category),
    })),
    education: corpus.education.map((entry) => ({
      id: entry.id,
      title: entry.title.fr,
    })),
  };
  return { system: `${atsRules()}\n${task}`, content: JSON.stringify(content) };
}
