import type { CorpusInput } from "../schema";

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
    id: "property-management",
    label: { fr: "Gestion immobilière", en: "Property management" },
    category: "business",
  },
  {
    id: "customer-relations",
    label: { fr: "Relation client", en: "Customer relations" },
    category: "business",
  },
];
