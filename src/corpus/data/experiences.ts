import type { CorpusInput } from "../schema";
import { fr, image } from "./helpers";

export const experiences: CorpusInput["experiences"] = [
  {
    id: "elloha",
    title: fr("Développeuse web et mobile frontend"),
    employer: {
      name: "elloha",
      location: "Perpignan",
      icon: image("employers/elloha.png", fr("logo elloha")),
    },
    period: { start: "2025-03" },
    domain: "tech",
    missions: [
      fr(
        "Refonte SaaS : développement frontend de la nouvelle plateforme en Next.js, React et TypeScript",
      ),
      fr(
        "Qualité : mise en place des tests E2E (Playwright) et unitaires (Vitest)",
      ),
      fr(
        "Produit : co-définition et priorisation de la roadmap SaaS ; spécifications fonctionnelles et techniques (Confluence, Jira)",
      ),
      fr(
        "Animation d'équipe : réunions techniques hebdomadaires, suivi de la charge et des ressources",
      ),
      fr(
        "IA & outillage : standardisation de Claude Code dans l'équipe (agents, skills, connecteurs), base de connaissances et application interne d'onboarding et de support",
      ),
    ],
    skills: [
      "nextjs",
      "react",
      "typescript",
      "playwright",
      "vitest",
      "agile-scrum",
    ],
  },
  {
    id: "gdd-keller-williams",
    title: fr("Développeuse web fullstack et mobile"),
    employer: {
      name: "GDD – Keller Williams",
      location: "Perpignan",
      icon: image("employers/kw.png", fr("logo keller williams")),
    },
    period: { start: "2023-02", end: "2025-02" },
    domain: "tech",
    missions: [
      fr(
        "Conception d'API REST (Symfony, Node.js / Express, Mongoose) et modélisation BDD (MongoDB, MySQL)",
      ),
      fr(
        "Applications web avec dashboards et intégration d'API (Next.js, React)",
      ),
      fr("Fonctionnalités : chat, blog, cartographie, filtres"),
      fr("Application mobile React Native"),
      fr("Déploiement Docker et mise en production continue (CI/CD)"),
      fr("Scripts d'automatisation (sauvegardes BDD)"),
      fr("Support client et encadrement de stagiaire"),
    ],
    skills: [
      "rest-api",
      "symfony",
      "nodejs",
      "express",
      "mongodb",
      "mysql",
      "nextjs",
      "react",
      "react-native",
      "docker",
      "ci-cd",
    ],
  },
  {
    id: "pret-a-tourner",
    title: fr("Développeuse web frontend (stage)"),
    employer: {
      name: "Prêt à Tourner",
      location: "Le Soler",
      icon: image("employers/pat.jpg", fr("logo Prêt-à-Tourner")),
    },
    period: { start: "2022-09", end: "2022-11" },
    domain: "tech",
    missions: [
      fr("Débogage backend (Symfony 3)"),
      fr("Ajout de fonctionnalités (jQuery, Bootstrap, Google Maps)"),
      fr("Refonte de la conception de la base de données"),
    ],
    skills: ["symfony", "javascript"],
  },
  {
    id: "agence-du-soleil",
    title: fr(
      "Gestionnaire de copropriété, agent de location saisonnière et d'accueil",
    ),
    employer: {
      name: "Agence du Soleil / Société Catalane de Gestion",
      location: "Perpignan, Saint-Cyprien, Canet, Le Barcarès",
      icon: image("employers/ads.jpg", fr("logo Agence du Soleil")),
    },
    period: { start: "2017-06", end: "2021-07" },
    domain: "real-estate",
    missions: [
      fr(
        "Suivi administratif, financier et juridique de 34 copropriétés (organisation des assemblées générales, suivi des sinistres)",
      ),
      fr(
        "Développement du portefeuille de locations saisonnières (70 à 80 logements) : réservations, suivi des locations, accueil des locataires, traitement des contentieux",
      ),
      fr(
        "Accueil physique et téléphonique, traitement préalable des demandes (location, transaction, syndic)",
      ),
    ],
    skills: ["property-management", "legal", "customer-relations"],
  },
  {
    id: "media-wave-store",
    title: fr("Assistante administrative et service clientèle"),
    employer: {
      name: "Media Wave Store",
      location: "Perpignan",
      icon: image("employers/mws.png", fr("logo Media Wave Store")),
    },
    period: { start: "2016-07", end: "2017-05" },
    domain: "retail",
    context: fr("Dans une entreprise italienne de e-commerce."),
    missions: [
      fr("Traduction et création d'annonces pour le site français"),
      fr("Gestion du SAV et de la relation avec les transporteurs"),
      fr("Amélioration des processus administratifs"),
      fr(
        "Appui à la relation employés / responsables (interprète et intermédiaire)",
      ),
    ],
    skills: ["customer-relations"],
  },
  {
    id: "dgfip",
    title: fr(
      "Auxiliaire administrative et juridique au service de la publicité foncière",
    ),
    employer: {
      name: "DGFIP",
      location: "Perpignan",
      icon: image("employers/dgfip.png", fr("logo DGFIP")),
    },
    period: { start: "2015-08", end: "2015-08" },
    domain: "legal",
    missions: [
      fr(
        "Enregistrement des actes de mutation de propriété, copies d'actes notariés, tâches administratives et de secrétariat",
      ),
    ],
    skills: ["legal"],
  },
  {
    id: "toulouse-metropole",
    title: fr(
      "Assistante administrative au Pôle local pour l'insertion et l'emploi",
    ),
    employer: {
      name: "Communauté Urbaine Toulouse Métropole",
      location: "Toulouse",
      icon: image("employers/cutm.jpg", fr("logo Toulouse Métropole")),
    },
    period: { start: "2013-05", end: "2014-02" },
    domain: "admin",
    missions: [
      fr("Instruction des demandes de financement"),
      fr(
        "Suivi administratif et comptes rendus lors des assemblées politiques",
      ),
    ],
    skills: [],
  },
  {
    id: "cemoi",
    title: fr("Agent de production agroalimentaire"),
    employer: { name: "Cémoi", location: "Perpignan" },
    period: { start: "2008-06", end: "2015-09" },
    domain: "industry",
    missions: [
      fr(
        "Conditionnement, déconditionnement et facing de tablettes de chocolat",
      ),
      fr("Encadrement d'équipes"),
      fr("Entretien et manipulation des machines de production et de levage"),
    ],
    skills: [],
  },
];
