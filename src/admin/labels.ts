import type { ExperienceDomain, SkillCategory } from "@/corpus/schema";

/** Les libellés français des valeurs fixes du Corpus, pour le Backoffice. */
export const categoryLabels: Record<SkillCategory, string> = {
  frontend: "Frontend",
  backend: "Backend",
  tooling: "Outils",
  language: "Langues",
  business: "Métier",
};

export const domainLabels: Record<ExperienceDomain, string> = {
  tech: "Tech",
  legal: "Juridique",
  "real-estate": "Immobilier",
  admin: "Administration",
  retail: "Commerce",
  industry: "Industrie",
};
