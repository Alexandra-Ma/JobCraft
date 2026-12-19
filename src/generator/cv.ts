import { z } from "zod";

/** A Cible: the job aimed at when there is no Annonce. */
export const cibleSchema = z.object({
  title: z.string().trim().min(1, "Le poste visé est obligatoire."),
  keywords: z.array(z.string().trim().min(1)).default([]),
  company: z.string().trim().min(1).optional(),
});

export type Cible = z.infer<typeof cibleSchema>;

/** How the text of an Annonce was obtained: pasted, or read from its page. */
export const extractions = ["pasted", "json-ld", "page-text"] as const;

/**
 * An Annonce: the text of the offer, kept since offers disappear online (Alexandra
 * can complete it, ADR 0015), with
 * its job, company and publication date, detected then checked by Alexandra.
 */
export const annonceSchema = z.object({
  text: z.string().trim().min(1, "Le texte de l'Annonce est obligatoire."),
  url: z.url("Ce lien n'est pas une adresse web.").optional(),
  /** Where it is published: the name of a Plateforme, created if new. */
  plateforme: z.string().trim().min(1).optional(),
  extraction: z.enum(extractions),
  title: z.string().trim().min(1, "Le poste est obligatoire."),
  company: z.string().trim().min(1).optional(),
  keywords: z.array(z.string().trim().min(1)).default([]),
  /** `AAAA-MM-JJ`; without it, the date it was added stands for it. */
  postedAt: z.iso.date("Une date au format jj/mm/aaaa.").optional(),
  /** The Date limite, `AAAA-MM-JJ`: the last day to answer, when the offer gives it. */
  deadline: z.iso.date("Une date au format jj/mm/aaaa.").optional(),
});

export type Annonce = z.infer<typeof annonceSchema>;

/** What a CV is written for: an Annonce or a Cible, never both. */
export type CvSource =
  | { kind: "annonce"; annonce: Annonce }
  | { kind: "cible"; cible: Cible };

/** The job, keywords and company aimed at, whatever the source: what the report covers. */
export function aimOf(source: CvSource): Cible {
  if (source.kind === "cible") return source.cible;
  const { title, company, keywords } = source.annonce;
  return { title, keywords, ...(company ? { company } : {}) };
}

const factPaths = z
  .array(z.string())
  .describe("Paths of the Faits it comes from");

/**
 * What the Provider is asked for: the choices and the rewording, by identifiers of the
 * Corpus and paths of Faits. The code builds the CV from it (`mergeDraft`).
 */
export const cvDraftSchema = z.object({
  title: z.string().describe("The job title for the CV, taken from the Corpus"),
  summary: z.object({ text: z.string(), facts: factPaths }),
  experiences: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      bullets: z.array(z.object({ text: z.string(), facts: factPaths })),
    }),
  ),
  skills: z.array(z.string()).describe("Identifiers or names of Skills"),
  education: z.array(z.string()).describe("Identifiers of Formations"),
  keywords: z.array(z.object({ term: z.string(), facts: factPaths })),
});

export type CvDraft = z.infer<typeof cvDraftSchema>;

/** A bullet of the CV: it cites its Faits, or says it was added by hand. */
export const bulletSchema = z.union([
  z.object({ text: z.string().min(1), facts: z.array(z.string()).min(1) }),
  z.object({ text: z.string().min(1), manual: z.literal(true) }),
]);

export type Bullet = z.infer<typeof bulletSchema>;

/** A CV généré, as stored and rendered. */
export const generatedCvSchema = z.object({
  header: z.object({
    name: z.string(),
    title: z.string(),
    email: z.string(),
    phone: z.string().optional(),
    links: z.array(z.object({ label: z.string(), url: z.string() })),
  }),
  summary: bulletSchema,
  sections: z.array(
    z.discriminatedUnion("kind", [
      z.object({
        kind: z.literal("experience"),
        items: z.array(
          z.object({
            experienceId: z.string(),
            title: z.string(),
            employer: z.string(),
            location: z.string(),
            start: z.string(),
            end: z.string().optional(),
            bullets: z.array(bulletSchema),
          }),
        ),
      }),
      z.object({
        kind: z.literal("skills"),
        skills: z.array(z.object({ skillId: z.string(), label: z.string() })),
      }),
      z.object({
        kind: z.literal("education"),
        items: z.array(
          z.object({
            educationId: z.string(),
            title: z.string(),
            school: z.string(),
            location: z.string(),
            year: z.number(),
          }),
        ),
      }),
      z.object({
        kind: z.literal("languages"),
        languages: z.array(
          z.object({
            skillId: z.string(),
            label: z.string(),
            level: z.string().optional(),
          }),
        ),
      }),
    ]),
  ),
  /**
   * The Profile's photo in the document: off by default, asked for CV by CV (Alexandra's
   * decision of 2026-10-29, against the ATS sources: `docs/regles-ats.md`).
   */
  photo: z.boolean().default(false),
});

export type GeneratedCv = z.infer<typeof generatedCvSchema>;

type SectionOf<Kind extends GeneratedCv["sections"][number]["kind"]> = Extract<
  GeneratedCv["sections"][number],
  { kind: Kind }
>;
/** An Experience of a CV: détaillée with bullets, mentionnée without (ADR 0016). */
export type ExperienceItem = SectionOf<"experience">["items"][number];
export type EducationItem = SectionOf<"education">["items"][number];
export type SkillItem = SectionOf<"skills">["skills"][number];
export type LanguageItem = SectionOf<"languages">["languages"][number];

/** What the CV covers of the Annonce or the Cible, and its Écarts. */
export const reportSchema = z.object({
  keywords: z.array(z.object({ term: z.string(), facts: z.array(z.string()) })),
  /** Keywords no Fait of the Corpus justifies: told, never written in the CV. */
  gaps: z.array(z.string()),
  /** What the merge set aside because the Corpus does not back it. */
  removed: z.array(z.string()),
});

export type Report = z.infer<typeof reportSchema>;

/** The French headings of the sections (`docs/regles-ats.md`). */
export const sectionTitles: Record<
  GeneratedCv["sections"][number]["kind"],
  string
> = {
  experience: "Expérience professionnelle",
  skills: "Compétences",
  education: "Formation",
  languages: "Langues",
};
