import type {
  ExperienceDomain,
  ProjectStatus,
  SkillCategoryNature,
} from "@/corpus/schema";

/** Les libellés français des valeurs fixes du Corpus, pour le Backoffice. */
export const domainLabels: Record<ExperienceDomain, string> = {
  tech: "Tech",
  legal: "Juridique",
  "real-estate": "Immobilier",
  admin: "Administration",
  retail: "Commerce",
  industry: "Industrie",
};

export const statusLabels: Record<ProjectStatus, string> = {
  live: "En ligne",
  delivered: "Livré, non déployé",
  "in-progress": "En cours",
};

export const linkKindLabels = {
  site: "Site",
  code: "Code",
  page: "Page",
} as const;

/** The Nature of a Skill category (ADR 0007). */
export const natureLabels: Record<SkillCategoryNature, string> = {
  skills: "Savoir-faire",
  business: "Métier",
  languages: "Langues",
};
