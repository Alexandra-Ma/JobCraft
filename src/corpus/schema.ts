import { z } from "zod";

/** Texte rédigé en français, avec une traduction anglaise facultative. */
export const localizedSchema = z.object({
  fr: z.string().min(1),
  en: z.string().min(1).optional(),
});

export const profileEntrySchema = z.object({
  name: z.string().min(1),
  title: localizedSchema,
  location: z.string().min(1),
  photo: z.object({
    src: z.string().startsWith("/"),
    alt: localizedSchema,
  }),
  summary: localizedSchema,
  /** Une phrase d'accroche, affichée dans la bannière du Portfolio. */
  tagline: localizedSchema,
});

export const skillCategories = [
  "frontend",
  "backend",
  "tooling",
  "language",
  "business",
] as const;

const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "identifiant en kebab-case");

/** Mois au format AAAA-MM. */
const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "mois au format AAAA-MM");

export const skillEntrySchema = z.object({
  id: idSchema,
  label: localizedSchema,
  category: z.enum(skillCategories),
  /** Niveau, pour les langues (CECRL). */
  level: z.string().optional(),
});

export const experienceDomains = [
  "tech",
  "legal",
  "real-estate",
  "admin",
  "retail",
  "industry",
] as const;

/** Une image sous /public, avec son texte alternatif. */
export const imageSchema = z.object({
  src: z.string().startsWith("/"),
  alt: localizedSchema,
});

export const experienceEntrySchema = z
  .object({
    id: idSchema,
    title: localizedSchema,
    employer: z.object({
      name: z.string().min(1),
      location: z.string().min(1),
      /** Icône de l'employeur ; un monogramme la remplace en attendant. */
      icon: imageSchema.optional(),
    }),
    /** Fin absente : l'Expérience est en cours. */
    period: z.object({ start: monthSchema, end: monthSchema.optional() }),
    domain: z.enum(experienceDomains),
    /** Contexte facultatif, en une phrase. */
    context: localizedSchema.optional(),
    missions: z.array(localizedSchema).min(1),
    skills: z.array(idSchema),
  })
  .refine(
    ({ period }) => !period.end || period.end >= period.start,
    "la fin d'une période précède son début",
  );

export const educationEntrySchema = z.object({
  id: idSchema,
  title: localizedSchema,
  school: z.object({
    name: z.string().min(1),
    location: z.string().min(1),
    /** Logo de l'école ; un monogramme le remplace en attendant. */
    logo: imageSchema.optional(),
  }),
  year: z.number().int().min(1990).max(2100),
});

export const contactEntrySchema = z.object({
  email: z.email(),
  links: z.array(
    z.object({
      id: idSchema,
      label: z.string().min(1),
      url: z.url({ protocol: /^https$/ }),
    }),
  ),
});

export const projectStatuses = ["live", "delivered", "in-progress"] as const;

export const projectEntrySchema = z
  .object({
    id: idSchema,
    title: localizedSchema,
    /** Une phrase : ce que le Projet change pour ses utilisateurs. */
    tagline: localizedSchema,
    status: z.enum(projectStatuses),
    period: z
      .object({ start: monthSchema, end: monthSchema.optional() })
      .optional(),
    /** Le rôle d'Alexandra en quelques mots. */
    role: localizedSchema,
    team: localizedSchema.optional(),
    /** Le cadre : une Expérience du Corpus, ou un cadre libre (« Bénévolat »). */
    setting: z.union([
      z.object({ experience: idSchema }),
      z.object({ label: localizedSchema }),
    ]),
    context: localizedSchema,
    contribution: localizedSchema,
    skills: z.array(idSchema),
    challenges: z.array(
      z.object({ title: localizedSchema, body: localizedSchema }),
    ),
    result: localizedSchema,
    screenshots: z.array(imageSchema),
    links: z.array(
      z.object({
        kind: z.enum(["site", "code", "page"]),
        label: z.string().min(1),
        url: z.url({ protocol: /^https$/ }),
      }),
    ),
    /** Contenu provisoire, à remplacer avant la mise en ligne. */
    draft: z.literal(true).optional(),
    /** Le Projet mis en avant sur la page « À propos » du Portfolio. */
    featured: z.literal(true).optional(),
  })
  .refine(
    ({ period }) => !period?.end || period.end >= period.start,
    "la fin d'une période précède son début",
  );

/** Les éléments d'une collection ont des identifiants uniques. */
function uniqueIds<T extends { id: string }>(items: T[], ctx: z.RefinementCtx) {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      ctx.addIssue({
        code: "custom",
        message: `identifiant en double : ${item.id}`,
        path: [index, "id"],
      });
    }
    seen.add(item.id);
  });
}

export const corpusSchema = z
  .object({
    profile: profileEntrySchema,
    skills: z.array(skillEntrySchema).superRefine(uniqueIds),
    experiences: z.array(experienceEntrySchema).superRefine(uniqueIds),
    education: z.array(educationEntrySchema).superRefine(uniqueIds),
    contact: contactEntrySchema,
    projects: z
      .array(projectEntrySchema)
      .superRefine(uniqueIds)
      .refine(
        (projects) =>
          projects.filter((project) => project.featured).length <= 1,
        "un seul Projet peut être mis en avant",
      ),
  })
  .superRefine((corpus, ctx) => {
    // Une Expérience ou un Projet ne cite que des Compétences et des Expériences qui existent.
    const skillIds = new Set(corpus.skills.map((skill) => skill.id));
    const experienceIds = new Set(corpus.experiences.map((e) => e.id));
    corpus.projects.forEach((project, index) => {
      for (const skill of project.skills) {
        if (!skillIds.has(skill)) {
          ctx.addIssue({
            code: "custom",
            message: `Compétence inconnue : ${skill} (Projet ${project.id})`,
            path: ["projects", index, "skills"],
          });
        }
      }
      if (
        "experience" in project.setting &&
        !experienceIds.has(project.setting.experience)
      ) {
        ctx.addIssue({
          code: "custom",
          message: `Expérience inconnue : ${project.setting.experience} (Projet ${project.id})`,
          path: ["projects", index, "setting"],
        });
      }
    });
    corpus.experiences.forEach((experience, index) => {
      for (const skill of experience.skills) {
        if (!skillIds.has(skill)) {
          ctx.addIssue({
            code: "custom",
            message: `Compétence inconnue : ${skill} (Expérience ${experience.id})`,
            path: ["experiences", index, "skills"],
          });
        }
      }
    });
  });

export type Localized = z.infer<typeof localizedSchema>;
export type CorpusImage = z.infer<typeof imageSchema>;
export type SkillCategory = (typeof skillCategories)[number];
export type ExperienceDomain = (typeof experienceDomains)[number];
export type ProjectStatus = (typeof projectStatuses)[number];
export type Corpus = z.infer<typeof corpusSchema>;
export type CorpusInput = z.input<typeof corpusSchema>;
