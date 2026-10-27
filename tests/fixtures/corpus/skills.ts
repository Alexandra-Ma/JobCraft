import type { CorpusInput } from "../../../src/corpus/schema.ts";

type Skill = CorpusInput["skills"][number];

const tech = (
  category: Skill["category"],
  id: string,
  label: string,
): Skill => ({ id, label: { fr: label }, category });

export const skills: CorpusInput["skills"] = [
  tech("frontend", "nextjs", "Next.js"),
  tech("frontend", "react", "React"),
  tech("frontend", "react-native", "React Native"),
  tech("frontend", "typescript", "TypeScript"),
  tech("frontend", "javascript", "JavaScript (ES6+)"),
  tech("frontend", "jquery", "jQuery"),
  tech("frontend", "html", "HTML5"),
  tech("frontend", "css", "CSS3"),
  tech("frontend", "sass", "Sass"),
  tech("frontend", "tailwindcss", "Tailwind CSS"),
  tech("frontend", "mui", "Material UI"),
  tech("frontend", "zod", "Zod"),
  tech("frontend", "twig", "Twig (Symfony)"),
  tech("frontend", "ssr-csr", "SSR / CSR"),
  tech("frontend", "seo", "SEO"),
  {
    id: "web-performance",
    label: { fr: "Performance web", en: "Web performance" },
    category: "frontend",
  },
  {
    id: "accessibility",
    label: { fr: "Accessibilité (a11y)", en: "Accessibility (a11y)" },
    category: "frontend",
  },

  tech("backend", "nodejs", "Node.js"),
  tech("backend", "express", "Express"),
  tech("backend", "symfony", "Symfony"),
  {
    id: "rest-api",
    label: { fr: "API REST", en: "REST APIs" },
    category: "backend",
  },
  tech("backend", "graphql", "GraphQL"),
  tech("backend", "mysql", "MySQL"),
  tech("backend", "postgresql", "PostgreSQL"),
  tech("backend", "mongodb", "MongoDB"),
  {
    id: "design-patterns",
    label: { fr: "Design patterns" },
    category: "backend",
  },

  tech("tooling", "git", "Git"),
  tech("tooling", "docker", "Docker"),
  tech("tooling", "ci-cd", "CI/CD"),
  tech("tooling", "traefik", "Traefik"),
  tech("tooling", "vitest", "Vitest"),
  tech("tooling", "playwright", "Playwright"),
  tech("tooling", "sentry", "Sentry"),
  {
    id: "code-review",
    label: { fr: "Revue de code", en: "Code review" },
    category: "tooling",
  },
  tech("tooling", "clean-code", "Clean code"),
  tech("tooling", "agile-scrum", "Agile / Scrum"),
  {
    id: "cross-browser",
    label: {
      fr: "Compatibilité cross-browser",
      en: "Cross-browser compatibility",
    },
    category: "tooling",
  },

  {
    id: "english",
    label: { fr: "Anglais", en: "English" },
    category: "language",
    level: "B2",
  },
  {
    id: "spanish",
    label: { fr: "Espagnol", en: "Spanish" },
    category: "language",
    level: "B2",
  },

  {
    id: "legal",
    label: { fr: "Juridique", en: "Legal" },
    category: "business",
  },
  {
    id: "eu-law",
    label: { fr: "Droit de l'Union européenne", en: "European Union law" },
    category: "business",
  },
  {
    id: "public-law",
    label: { fr: "Droit public", en: "Public law" },
    category: "business",
  },
  {
    id: "customer-relations",
    label: { fr: "Relation client", en: "Customer relations" },
    category: "business",
  },
  {
    id: "co-ownership-management",
    label: {
      fr: "Gestion administrative et financière de copropriétés",
      en: "Co-ownership administration and finance",
    },
    category: "business",
  },
  {
    id: "co-ownership-law",
    label: { fr: "Droit de la copropriété", en: "Co-ownership law" },
    category: "business",
  },
  {
    id: "general-meetings",
    label: {
      fr: "Organisation d'assemblées générales",
      en: "General meeting organization",
    },
    category: "business",
  },
  {
    id: "works-coordination",
    label: { fr: "Coordination de travaux", en: "Works coordination" },
    category: "business",
  },
  {
    id: "claims-management",
    label: { fr: "Gestion des sinistres", en: "Insurance claims management" },
    category: "business",
  },
  {
    id: "seasonal-rental-management",
    label: {
      fr: "Gestion locative saisonnière",
      en: "Seasonal rental management",
    },
    category: "business",
  },
  {
    id: "booking-management",
    label: {
      fr: "Gestion des réservations et encaissements",
      en: "Booking and payment management",
    },
    category: "business",
  },
  {
    id: "dynamic-pricing",
    label: {
      fr: "Veille de marché et tarification dynamique",
      en: "Market watch and dynamic pricing",
    },
    category: "business",
  },
  {
    id: "process-automation",
    label: {
      fr: "Automatisation des processus",
      en: "Process automation",
    },
    category: "business",
  },
  {
    id: "owner-tenant-relations",
    label: {
      fr: "Relations propriétaires et locataires",
      en: "Owner and tenant relations",
    },
    category: "business",
  },
];
