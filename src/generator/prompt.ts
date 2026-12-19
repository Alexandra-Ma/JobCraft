import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { Corpus } from "@/corpus/schema";
import { aimOf, type CvSource } from "./cv";
import { listFacts } from "./facts";

/** The Annonce or the Cible: what changes from one generation to the next. */
export const promptAimSchema = z.object({
  title: z.string(),
  keywords: z.array(z.string()),
  company: z.string().optional(),
  /** The text of the Annonce, when there is one. */
  annonce: z.string().optional(),
});

/** The Corpus by Faits: the same from one generation to the next, so cached. */
export const promptCorpusSchema = z.object({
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

export type PromptAim = z.infer<typeof promptAimSchema>;
export type PromptCorpus = z.infer<typeof promptCorpusSchema>;

let rules: string | undefined;

/** The ATS rules validated by Alexandra: the system prompt (`docs/regles-ats.md`). */
export function atsRules(): string {
  rules ??= readFileSync(join(process.cwd(), "docs", "regles-ats.md"), "utf8");
  return rules;
}

const task = `
## Ta tâche
Tu reçois le Corpus d'Alexandra, découpé en Faits : chaque Fait a un chemin (\`experiences/elloha/missions/2\`) et un texte. Puis une Annonce (son texte, le poste, l'entreprise et les mots-clés relevés et vérifiés par Alexandra) ou une Cible (le poste visé, ses mots-clés, parfois l'entreprise).
Propose le CV en JSON, au format demandé :
- \`title\` : l'intitulé du CV, pris dans le Corpus (l'intitulé d'une Expérience ou l'une de ses variantes).
- \`summary\` : le Profil, en deux ou trois phrases, avec les chemins des Faits qui le justifient.
- \`experiences\` : seulement les Expériences à détailler, celles qui répondent à l'Annonce ou à la Cible, par identifiant, avec leur intitulé (celui du Corpus ou une variante) et leurs puces ; chaque puce cite les chemins des Faits dont elle vient. Les autres Expériences du Corpus seront ajoutées au CV sans puces, et toutes rangées de la plus récente à la plus ancienne : ne les propose pas, et ne compte pas sur leur ordre.
- \`skills\` : les identifiants des Compétences à lister, langues comprises ; \`education\` : les identifiants des Formations.
Avec une Annonce, reprends ses termes (intitulé, compétences) quand le Corpus les justifie : une variante d'intitulé, un synonyme de Compétence.
- \`keywords\` : chaque mot-clé de l'Annonce ou de la Cible, avec les chemins des Faits qui le couvrent ; aucun chemin s'il n'est pas couvert (c'est un Écart).
`;

/** Headings of the content, read back by the demo Provider. */
export const corpusHeading = "# Le Corpus";
export const aimHeadings = { annonce: "# L'Annonce", cible: "# La Cible" };

/** The Corpus by Faits, as every prompt gives it: cached from one request to the next. */
export function corpusContext(corpus: Corpus): string {
  const languages = new Set(
    corpus.skillCategories
      .filter((category) => category.nature === "languages")
      .map((category) => category.id),
  );
  const context: PromptCorpus = {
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
  return `${corpusHeading}\n${JSON.stringify(context)}`;
}

/** The system prompt, the context (the Corpus) and the content (the Annonce or the Cible). */
export function buildPrompt(
  corpus: Corpus,
  source: CvSource,
): { system: string; context: string; content: string } {
  const aim = aimOf(source);
  const content: PromptAim = {
    title: aim.title,
    keywords: aim.keywords,
    ...(aim.company ? { company: aim.company } : {}),
    ...(source.kind === "annonce" ? { annonce: source.annonce.text } : {}),
  };
  return {
    system: `${atsRules()}\n${task}`,
    context: corpusContext(corpus),
    content: `${aimHeadings[source.kind]}\n${JSON.stringify(content)}`,
  };
}
