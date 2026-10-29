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

const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "identifiant en kebab-case");

/**
 * What the Skills of a category are (ADR 0007): know-how to justify by Experiences or
 * Projects, business, or languages (with a CEFR level). The Nature carries the rules.
 */
export const skillCategoryNatures = [
  "skills",
  "business",
  "languages",
] as const;

export const skillCategoryEntrySchema = z.object({
  id: idSchema,
  label: localizedSchema,
  /** A short sign shown on the site (`</>`); « • » without one. */
  symbol: z.string().min(1).max(4).optional(),
  nature: z.enum(skillCategoryNatures),
});

/**
 * The Skill categories before they became data: written by the migration into an
 * existing database, and given to a Corpus that has none (an older export).
 */
export function defaultSkillCategories(): (z.input<
  typeof skillCategoryEntrySchema
> & { aliases?: string[] })[] {
  return [
    {
      id: "frontend",
      label: { fr: "Frontend", en: "Frontend" },
      symbol: "</>",
      nature: "skills",
      aliases: ["front", "front end"],
    },
    {
      id: "backend",
      label: { fr: "Backend", en: "Backend" },
      symbol: "{ }",
      nature: "skills",
      aliases: ["back", "back end"],
    },
    {
      id: "tooling",
      label: { fr: "Outillage", en: "Tooling" },
      symbol: ">_",
      nature: "skills",
      aliases: ["outils", "tools"],
    },
    {
      id: "language",
      label: { fr: "Langues", en: "Languages" },
      symbol: "Aa",
      nature: "languages",
    },
    {
      id: "business",
      label: { fr: "Métier", en: "Business" },
      symbol: "§",
      nature: "business",
      aliases: ["métiers"],
    },
  ];
}

/** Mois au format AAAA-MM. */
const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "mois au format AAAA-MM");

export const skillEntrySchema = z.object({
  id: idSchema,
  label: localizedSchema,
  /** The identifier of a Skill category of the Corpus. */
  category: idSchema,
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

const experienceFields = z.object({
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
});

/** Une période ne finit pas avant de commencer. */
const periodInOrder = ({
  period,
}: {
  period?: { start: string; end?: string };
}) => !period?.end || period.end >= period.start;
const periodOrderMessage = "la fin d'une période précède son début";

export const experienceEntrySchema = experienceFields.refine(
  periodInOrder,
  periodOrderMessage,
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

const projectFields = z.object({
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
  /** Contenu provisoire : publié, mais signalé comme tel (à ne pas confondre avec la Visibilité). */
  draft: z.literal(true).optional(),
  /** Le Projet mis en avant sur la page « À propos » du Portfolio. */
  featured: z.literal(true).optional(),
});

export const projectEntrySchema = projectFields.refine(
  periodInOrder,
  periodOrderMessage,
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

type Linked = {
  skillCategories: { id: string }[];
  skills: { id: string; category: string }[];
  experiences: { id: string; skills: string[] }[];
  projects: {
    id: string;
    skills: string[];
    setting: { experience: string } | { label: Localized };
  }[];
};

/** Une Expérience ou un Projet ne cite que des Compétences et des Expériences qui existent. */
function checkReferences(corpus: Linked, ctx: z.RefinementCtx) {
  const categoryIds = new Set(corpus.skillCategories.map((entry) => entry.id));
  corpus.skills.forEach((skill, index) => {
    if (!categoryIds.has(skill.category)) {
      ctx.addIssue({
        code: "custom",
        message: `Catégorie de Compétences inconnue : ${skill.category} (Compétence ${skill.id})`,
        path: ["skills", index, "category"],
      });
    }
  });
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
}

const oneFeaturedProject = [
  (projects: { featured?: true }[]) =>
    projects.filter((project) => project.featured).length <= 1,
  "un seul Projet peut être mis en avant",
] as const;

/** Le Corpus tel que le voit le public : l'API, le Rendu Humain et Gally. */
export const publicCorpusSchema = z
  .object({
    profile: profileEntrySchema,
    skillCategories: z.array(skillCategoryEntrySchema).superRefine(uniqueIds),
    skills: z.array(skillEntrySchema).superRefine(uniqueIds),
    experiences: z.array(experienceEntrySchema).superRefine(uniqueIds),
    education: z.array(educationEntrySchema).superRefine(uniqueIds),
    contact: contactEntrySchema,
    projects: z
      .array(projectEntrySchema)
      .superRefine(uniqueIds)
      .refine(...oneFeaturedProject),
  })
  .superRefine(checkReferences);

export const visibilities = ["public", "prive"] as const;

/** Public par défaut ; un élément privé sert aux CV générés mais n'est jamais exposé. */
const visibilitySchema = z.enum(visibilities).default("public");

/**
 * Le Corpus complet, public et privé, tel que le voient le Backoffice et le générateur
 * de CV. Les champs ajoutés ici sont tous privés : le schéma public les retire.
 */
export const corpusSchema = z
  .object({
    profile: profileEntrySchema,
    skillCategories: z
      .array(
        skillCategoryEntrySchema.extend({
          /** Other names the Assistant knows it by (« front »). */
          aliases: z.array(z.string().min(1)).optional(),
        }),
      )
      .superRefine(uniqueIds)
      // A Corpus from before the categories were data (an older export): today's five.
      .default(defaultSkillCategories),
    skills: z
      .array(
        skillEntrySchema.extend({
          visibility: visibilitySchema,
          /** Synonymes (React → React.js, ReactJS), pour reconnaître les mots-clés d'une annonce. */
          aliases: z.array(z.string().min(1)).optional(),
        }),
      )
      .superRefine(uniqueIds)
      .superRefine((skills, ctx) => {
        // The Skill categories live under /admin/competences/categories in the Backoffice.
        skills.forEach((skill, index) => {
          if (skill.id === "categories") {
            ctx.addIssue({
              code: "custom",
              message: "l'identifiant « categories » est réservé",
              path: [index, "id"],
            });
          }
        });
      }),
    experiences: z
      .array(
        experienceFields
          .extend({
            visibility: visibilitySchema,
            /** Réalisations chiffrées. */
            achievements: z.array(localizedSchema).optional(),
            /** Autres intitulés possibles pour le même poste. */
            titleVariants: z.array(localizedSchema).optional(),
          })
          .refine(periodInOrder, periodOrderMessage),
      )
      .superRefine(uniqueIds),
    education: z
      .array(educationEntrySchema.extend({ visibility: visibilitySchema }))
      .superRefine(uniqueIds),
    contact: contactEntrySchema.extend({
      phone: z.string().min(1).optional(),
      address: z.string().min(1).optional(),
    }),
    projects: z
      .array(
        projectFields
          .extend({ visibility: visibilitySchema })
          .refine(periodInOrder, periodOrderMessage),
      )
      .superRefine(uniqueIds)
      .refine(...oneFeaturedProject),
  })
  .superRefine(checkReferences)
  .superRefine((corpus, ctx) => {
    // Le cadre d'un Projet public est affiché : il ne peut pas être une Expérience privée.
    const privateExperiences = new Set(
      corpus.experiences
        .filter((experience) => experience.visibility === "prive")
        .map((experience) => experience.id),
    );
    corpus.projects.forEach((project, index) => {
      if (
        project.visibility === "public" &&
        "experience" in project.setting &&
        privateExperiences.has(project.setting.experience)
      ) {
        ctx.addIssue({
          code: "custom",
          message: `Le Projet public ${project.id} a pour cadre l'Expérience privée ${project.setting.experience}`,
          path: ["projects", index, "setting"],
        });
      }
    });
  });

/**
 * Le Corpus public tiré du Corpus complet : éléments privés écartés, références vers
 * eux retirées, champs privés supprimés par le schéma public.
 */
export function toPublicCorpus(corpus: Corpus): PublicCorpus {
  const isPublic = (entry: { visibility: Visibility }) =>
    entry.visibility === "public";
  const skills = corpus.skills.filter(isPublic);
  const publicSkills = new Set(skills.map((skill) => skill.id));
  // A category with no public Skill is not shown; its synonyms never are (public schema).
  const usedCategories = new Set(skills.map((skill) => skill.category));
  const withPublicSkills = <Entry extends { skills: string[] }>(
    entry: Entry,
  ) => ({
    ...entry,
    skills: entry.skills.filter((id) => publicSkills.has(id)),
  });
  return publicCorpusSchema.parse({
    profile: corpus.profile,
    contact: corpus.contact,
    skillCategories: corpus.skillCategories.filter((entry) =>
      usedCategories.has(entry.id),
    ),
    skills,
    experiences: corpus.experiences.filter(isPublic).map(withPublicSkills),
    education: corpus.education.filter(isPublic),
    projects: corpus.projects.filter(isPublic).map(withPublicSkills),
  });
}

export type Localized = z.infer<typeof localizedSchema>;
export type CorpusImage = z.infer<typeof imageSchema>;
export type SkillCategoryNature = (typeof skillCategoryNatures)[number];
export type ExperienceDomain = (typeof experienceDomains)[number];
export type ProjectStatus = (typeof projectStatuses)[number];
export type Visibility = (typeof visibilities)[number];
/** Le Corpus complet, public et privé. */
export type Corpus = z.infer<typeof corpusSchema>;
export type CorpusInput = z.input<typeof corpusSchema>;
export type PublicCorpus = z.infer<typeof publicCorpusSchema>;
