import { z } from "zod";
import type { Provider } from "./provider";

/** What the Provider reads in the text of an Annonce; empty when it does not say. */
export const annonceAnalysisSchema = z.object({
  title: z.string().describe("The job offered, as the Annonce names it"),
  company: z.string().describe("The company that hires; empty if not said"),
  postedAt: z
    .string()
    .describe("Publication date, YYYY-MM-DD; empty if not said"),
  keywords: z
    .array(z.string())
    .describe("Skills, tools and qualifications asked for, as written"),
});

export type AnnonceAnalysis = z.infer<typeof annonceAnalysisSchema>;

const system = `Tu lis une offre d'emploi (une Annonce) pour préparer un CV ciblé.
Relève, en JSON au format demandé :
- \`title\` : l'intitulé du poste, tel que l'Annonce l'écrit, sans « H/F » ni lieu.
- \`company\` : l'entreprise qui recrute ; vide si l'Annonce ne la nomme pas (un cabinet de recrutement n'est pas l'entreprise, sauf s'il recrute pour lui-même).
- \`postedAt\` : la date de publication au format AAAA-MM-JJ, seulement si l'Annonce la donne ; sinon vide. N'invente aucune date.
- \`keywords\` : les compétences, outils, méthodes et qualifications demandés, tels qu'ils sont écrits (« React », « TypeScript », « tests end-to-end »), dix à vingt au plus, sans doublon ni phrase entière.`;

/** What the analysis found, the empty values left out. */
export type AnnonceDetection = {
  title: string;
  company?: string;
  postedAt?: string;
  keywords: string[];
};

/**
 * Asks the Provider for the job, company, date and keywords of an Annonce, one more
 * try if the output is invalid. Alexandra checks them before the generation.
 */
export async function analyzeAnnonce(
  text: string,
  provider: Provider,
): Promise<AnnonceDetection> {
  const ask = (previousError?: string) =>
    provider.generate({
      system,
      context: "",
      content: `# L'Annonce\n${text}`,
      schema: annonceAnalysisSchema,
      ...(previousError ? { previousError } : {}),
    });
  let analysis = annonceAnalysisSchema.safeParse((await ask()).output);
  if (!analysis.success) {
    analysis = annonceAnalysisSchema.safeParse(
      (await ask(z.prettifyError(analysis.error))).output,
    );
  }
  if (!analysis.success) {
    throw new Error("L'Annonce n'a pas pu être analysée.");
  }
  const { title, company, postedAt, keywords } = analysis.data;
  const seen = new Set<string>();
  return {
    title: title.trim(),
    ...(company.trim() ? { company: company.trim() } : {}),
    ...(z.iso.date().safeParse(postedAt.trim()).success
      ? { postedAt: postedAt.trim() }
      : {}),
    keywords: keywords
      .map((keyword) => keyword.trim())
      .filter((keyword) => {
        const key = keyword.toLowerCase();
        if (!keyword || seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
  };
}
