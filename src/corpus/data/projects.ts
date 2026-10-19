import { repositoryUrl } from "@/site";
import type { CorpusInput } from "../schema";

type Project = CorpusInput["projects"][number];

const fr = (text: string) => ({ fr: text });

/** Texte à écrire par Alexandra : affiché tel quel, entre crochets. */
const todo = (hint: string) => fr(`[À rédiger : ${hint}]`);

const placeholderScreenshot = (
  what: string,
): Project["screenshots"][number] => ({
  src: "/images/projects/placeholder.svg",
  alt: fr(`Capture à venir : ${what}`),
});

export const projects: CorpusInput["projects"] = [
  {
    id: "ce-site",
    title: { fr: "Ce site", en: "This site" },
    tagline: fr(
      "Un CV présenté comme une API documentée, dont chaque Route est réellement appelable.",
    ),
    status: "in-progress",
    period: { start: "2026-10" },
    role: fr("Conception et développement"),
    setting: { label: { fr: "Projet personnel", en: "Personal project" } },
    context: fr(
      "Un CV PDF raconte un savoir-faire sans le montrer. Ce site expose le parcours d'Alexandra sous forme d'API, lisible aussi bien par un développeur que par un recruteur.",
    ),
    contribution: fr(
      "Conception de l'API et de son contrat OpenAPI, de l'interface façon documentation d'API et des trois Rendus (JSON, YAML, Humain) ; tests et intégration continue.",
    ),
    skills: [
      "nextjs",
      "react",
      "typescript",
      "zod",
      "tailwindcss",
      "rest-api",
      "vitest",
      "playwright",
      "accessibility",
      "ci-cd",
    ],
    challenges: [
      {
        title: fr("Une vraie API, pas une maquette"),
        body: fr(
          "L'interface appelle l'API par HTTP comme n'importe quel client : la commande curl affichée est celle qui vient d'être exécutée.",
        ),
      },
      {
        title: fr("Une seule source de vérité"),
        body: fr(
          "Le schéma Zod du Corpus valide les données au build et génère la spécification OpenAPI : la documentation ne peut pas diverger de l'API.",
        ),
      },
      {
        title: fr("Deux publics, un même écran"),
        body: fr(
          "Les Rendus JSON et YAML servent les développeurs ; le Rendu Humain met la même réponse en forme pour les recruteurs.",
        ),
      },
    ],
    result: todo("résultat après la mise en ligne"),
    screenshots: [placeholderScreenshot("l'Aperçu du Profil en Rendu Humain")],
    links: [{ kind: "code", label: "Code source", url: repositoryUrl }],
    draft: true,
  },
  {
    id: "refonte-saas-elloha",
    title: fr("Refonte du SaaS Elloha"),
    tagline: todo("ce que la refonte change pour les utilisateurs d'Elloha"),
    status: "live",
    period: { start: "2025-03" },
    role: fr("Développeuse frontend"),
    team: todo("taille et composition de l'équipe"),
    setting: { experience: "elloha" },
    context: todo("ce qui existait, pourquoi la refonte, pour qui"),
    contribution: todo(
      "écrans, composants et décisions dont tu étais responsable, avec qui",
    ),
    skills: ["nextjs", "react", "typescript", "playwright", "vitest"],
    challenges: [
      {
        title: todo("défi technique"),
        body: todo("le problème, l'option retenue et pourquoi"),
      },
      {
        title: todo("défi produit ou métier"),
        body: todo("comment le besoin métier a orienté la solution"),
      },
      {
        title: todo("défi de qualité"),
        body: todo("tests, revue, documentation"),
      },
    ],
    result: todo("résultat concret, sans chiffre inventé"),
    screenshots: [
      placeholderScreenshot("écran principal de la nouvelle plateforme"),
    ],
    links: [
      { kind: "page", label: "elloha.com", url: "https://www.elloha.com" },
    ],
    draft: true,
  },
  {
    id: "generateur-sites-agents",
    title: fr("Générateur de sites pour agents immobiliers"),
    tagline: todo("ce que le générateur permettait aux agents"),
    status: "delivered",
    role: todo("ton rôle en quelques mots"),
    setting: { experience: "gdd-keller-williams" },
    context: todo("le besoin des agents et de GDD"),
    contribution: todo("ce que tu as conçu et développé"),
    skills: ["nextjs", "react"],
    challenges: [
      {
        title: todo("défi technique"),
        body: todo("le problème, l'option retenue et pourquoi"),
      },
    ],
    result: todo("ce qui a été livré, et pourquoi il n'est plus en ligne"),
    screenshots: [
      placeholderScreenshot("un site généré, sur données fictives"),
    ],
    links: [],
    draft: true,
  },
  {
    id: "suivi-maraudes",
    title: fr("Application de suivi des maraudes"),
    tagline: todo("ce que l'application apportait aux bénévoles"),
    status: "delivered",
    role: todo("ton rôle en quelques mots"),
    setting: { label: { fr: "Bénévolat", en: "Volunteering" } },
    context: todo("l'association, son besoin"),
    contribution: todo("ce que tu as conçu et développé"),
    skills: [],
    challenges: [
      {
        title: todo("défi technique ou de sensibilité des données"),
        body: todo("le problème, l'option retenue et pourquoi"),
      },
    ],
    result: todo("livrée au client, qui y a finalement renoncé"),
    screenshots: [placeholderScreenshot("l'application, sur données fictives")],
    links: [],
    draft: true,
  },
];
