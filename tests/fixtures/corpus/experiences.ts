import type { CorpusInput } from "../../../src/corpus/schema.ts";
import { image } from "./helpers.ts";

export const experiences: CorpusInput["experiences"] = [
  {
    id: "elloha",
    title: {
      fr: "Développeuse web et mobile frontend",
      en: "Frontend web and mobile developer",
    },
    employer: {
      name: "elloha",
      location: "Perpignan",
      icon: image("employers/elloha.png", {
        fr: "logo elloha",
        en: "elloha logo",
      }),
    },
    period: { start: "2025-03" },
    domain: "tech",
    missions: [
      {
        fr: "Refonte SaaS : participation à l'élaboration du produit (définition des fonctionnalités, propositions de maquettes) et développement frontend de la nouvelle plateforme en Next.js, React et TypeScript",
        en: "SaaS rebuild: contributed to shaping the product (feature definition, mockup proposals) and developed the frontend of the new platform in Next.js, React and TypeScript",
      },
      {
        fr: "Qualité : mise en place des tests E2E (Playwright) et unitaires (Vitest)",
        en: "Quality: set up end-to-end (Playwright) and unit (Vitest) testing",
      },
      {
        fr: "Produit : co-définition et priorisation de la roadmap SaaS ; spécifications fonctionnelles et techniques (Confluence, Jira)",
        en: "Product: co-defined and prioritized the SaaS roadmap; wrote functional and technical specifications (Confluence, Jira)",
      },
      {
        fr: "Animation d'équipe : réunions techniques hebdomadaires, suivi de la charge et des ressources",
        en: "Team leadership: weekly technical meetings, workload and resource tracking",
      },
      {
        fr: "IA & outillage : standardisation de Claude Code dans l'équipe (agents, skills, connecteurs), base de connaissances et application interne d'onboarding et de support",
        en: "AI & tooling: standardized Claude Code across the team (agents, skills, connectors), built a knowledge base and an internal onboarding and support app",
      },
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
    title: {
      fr: "Développeuse web fullstack et mobile",
      en: "Full-stack web and mobile developer",
    },
    employer: {
      name: "GDD – Keller Williams",
      location: "Perpignan",
      icon: image("employers/kw.png", {
        fr: "logo keller williams",
        en: "Keller Williams logo",
      }),
    },
    period: { start: "2023-02", end: "2025-02" },
    domain: "tech",
    missions: [
      {
        fr: "Conception d'API REST (Symfony, Node.js / Express, Mongoose) et modélisation BDD (MongoDB, MySQL)",
        en: "Designed REST APIs (Symfony, Node.js / Express, Mongoose) and data models (MongoDB, MySQL)",
      },
      {
        fr: "Applications web avec dashboards et intégration d'API (Next.js, React)",
        en: "Web applications with dashboards and API integration (Next.js, React)",
      },
      {
        fr: "Fonctionnalités : chat, blog, cartographie, filtres",
        en: "Features: chat, blog, maps, filters",
      },
      {
        fr: "Application mobile React Native",
        en: "React Native mobile app",
      },
      {
        fr: "Déploiement Docker et mise en production continue (CI/CD)",
        en: "Docker deployment and continuous delivery (CI/CD)",
      },
      {
        fr: "Scripts d'automatisation (sauvegardes BDD)",
        en: "Automation scripts (database backups)",
      },
      {
        fr: "Support client et encadrement de stagiaire",
        en: "Customer support and intern mentoring",
      },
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
    title: {
      fr: "Développeuse web frontend (stage)",
      en: "Frontend web developer (internship)",
    },
    employer: {
      name: "Prêt à Tourner",
      location: "Le Soler",
      icon: image("employers/pat.jpg", {
        fr: "logo Prêt-à-Tourner",
        en: "Prêt-à-Tourner logo",
      }),
    },
    period: { start: "2022-09", end: "2022-11" },
    domain: "tech",
    missions: [
      {
        fr: "Débogage backend (Symfony 3)",
        en: "Backend debugging (Symfony 3)",
      },
      {
        fr: "Ajout de fonctionnalités (jQuery, Bootstrap, Google Maps)",
        en: "New features (jQuery, Bootstrap, Google Maps)",
      },
      {
        fr: "Refonte de la conception de la base de données",
        en: "Database schema redesign",
      },
    ],
    skills: ["symfony", "javascript", "jquery"],
  },
  {
    id: "socagest",
    title: { fr: "Gestionnaire de copropriété", en: "Co-ownership manager" },
    employer: {
      name: "Société Catalane de Gestion",
      location: "Le Barcarès",
      icon: image("employers/ads.jpg", {
        fr: "logo Agence du Soleil",
        en: "Agence du Soleil logo",
      }),
    },
    period: { start: "2020-11", end: "2021-07" },
    domain: "real-estate",
    missions: [
      {
        fr: "Suivi administratif, financier et juridique de 34 copropriétés ",
        en: "Administrative, financial and legal management of 34 co-ownership properties",
      },
      {
        fr: "Organisation des Assemblées générales et Conseils syndicaux",
        en: "Organized general meetings and owners' council meetings",
      },
      {
        fr: "Gestion et coordination des travaux votés",
        en: "Managed and coordinated approved building works",
      },
      {
        fr: "Suivi des sinistres",
        en: "Insurance claims follow-up",
      },
      {
        fr: "Gestion des relations propriétaires et locataires",
        en: "Owner and tenant relations",
      },
    ],
    skills: [
      "co-ownership-management",
      "co-ownership-law",
      "general-meetings",
      "works-coordination",
      "claims-management",
      "owner-tenant-relations",
    ],
  },
  {
    id: "agence-du-soleil",
    title: {
      fr: "Agent de location saisonnière et d'accueil",
      en: "Vacation rental and front desk agent",
    },
    employer: {
      name: "Agence du Soleil",
      location: "Perpignan, Saint-Cyprien, Canet, Le Barcarès",
      icon: image("employers/ads.jpg", {
        fr: "logo Agence du Soleil",
        en: "Agence du Soleil logo",
      }),
    },
    period: { start: "2017-06", end: "2020-11" },
    domain: "real-estate",
    missions: [
      {
        fr: "Développement et gestion du portefeuille de locations saisonnières (70 à 80 logements)",
        en: "Grew and managed the vacation rental portfolio (70 to 80 properties)",
      },
      {
        fr: "Gestion des réservations et suivi de location - accueil des locataires, encaissements, dépannages",
        en: "Bookings and rental follow-up: guest check-in, payments, maintenance callouts",
      },
      {
        fr: "Veille du marché et configuration dynamique des prix en relation avec les propriétaires",
        en: "Market monitoring and dynamic pricing in agreement with owners",
      },
      {
        fr: "Résolution des litiges avec les locataires et propriétaires et traitements pré-contentieux",
        en: "Resolved disputes with tenants and owners, handled pre-litigation cases",
      },
      {
        fr: "Automatisation du renseignement et du suivi des demandes de locations",
        en: "Automated rental inquiry responses and follow-up",
      },
      {
        fr: "Accueil physique et téléphonique, traitement préalable des demandes (location, transaction, syndic)",
        en: "In-person and phone reception, first-line handling of requests (rentals, sales, property management)",
      },
    ],
    skills: [
      "seasonal-rental-management",
      "booking-management",
      "dynamic-pricing",
      "process-automation",
      "owner-tenant-relations",
      "legal",
      "customer-relations",
    ],
  },
  {
    id: "media-wave-store",
    title: {
      fr: "Assistante administrative et service clientèle",
      en: "Administrative and customer service assistant",
    },
    employer: {
      name: "Media Wave Store",
      location: "Perpignan",
      icon: image("employers/mws.png", {
        fr: "logo Media Wave Store",
        en: "Media Wave Store logo",
      }),
    },
    period: { start: "2016-07", end: "2017-05" },
    domain: "retail",
    context: {
      fr: "Dans une entreprise italienne de e-commerce.",
      en: "At an Italian e-commerce company.",
    },
    missions: [
      {
        fr: "Traduction et création d'annonces pour le site français depuis l'italien et l'espagnol pour la mise en ligne des annonces sur le site français et le market place Amazon",
        en: "Translated product listings from Italian and Spanish and created them for the French website and the Amazon marketplace",
      },
      {
        fr: "Gestion du SAV et de la relation avec les transporteurs",
        en: "Handled after-sales service and carrier relations",
      },
      {
        fr: "Amélioration des processus administratifs",
        en: "Improved administrative processes",
      },
      {
        fr: "Appui à la relation employés / responsables (interprète et intermédiaire)",
        en: "Supported communication between staff and managers (interpreter and go-between)",
      },
    ],
    skills: ["customer-relations"],
  },
  {
    id: "dgfip",
    title: {
      fr: "Auxiliaire administrative et juridique au service de la publicité foncière",
      en: "Administrative and legal assistant at the land registry office",
    },
    employer: {
      name: "DGFIP",
      location: "Perpignan",
      icon: image("employers/dgfip.png", {
        fr: "logo DGFIP",
        en: "DGFIP logo",
      }),
    },
    period: { start: "2015-08", end: "2015-08" },
    domain: "legal",
    missions: [
      {
        fr: "Enregistrement des actes de mutation de propriété",
        en: "Recorded property transfer deeds",
      },
      {
        fr: "Copies d'actes notariés",
        en: "Copies of notarial deeds",
      },
      {
        fr: "Tâches administratives et de secrétariat",
        en: "Administrative and secretarial tasks",
      },
    ],
    skills: ["legal"],
  },
  {
    id: "toulouse-metropole",
    title: {
      fr: "Assistante administrative au Pôle local pour l'insertion et l'emploi",
      en: "Administrative assistant at the local employment and integration office",
    },
    employer: {
      name: "Communauté Urbaine Toulouse Métropole",
      location: "Toulouse",
      icon: image("employers/cutm.jpg", {
        fr: "logo Toulouse Métropole",
        en: "Toulouse Métropole logo",
      }),
    },
    period: { start: "2013-05", end: "2014-02" },
    domain: "admin",
    missions: [
      {
        fr: "Instruction et contrôles des dossiers de demandes de financement",
        en: "Reviewed and checked funding applications",
      },
      {
        fr: "Suivi administratif et comptes rendus lors des assemblées politiques",
        en: "Administrative follow-up and minutes of council meetings",
      },
      {
        fr: "Tâches administratives et de secrétariat",
        en: "Administrative and secretarial tasks",
      },
    ],
    skills: ["eu-law", "public-law"],
  },
  {
    id: "cemoi",
    title: {
      fr: "Agent de production agroalimentaire",
      en: "Food production operator",
    },
    employer: { name: "Cémoi", location: "Perpignan" },
    period: { start: "2008-06", end: "2015-09" },
    domain: "industry",
    missions: [
      {
        fr: "Conditionnement, déconditionnement et facing de tablettes de chocolat",
        en: "Packing, unpacking and facing of chocolate bars",
      },
      {
        fr: "Encadrement d'équipes",
        en: "Team supervision",
      },
      {
        fr: "Entretien et manipulation des machines de production et de levage",
        en: "Operated and maintained production and lifting equipment",
      },
    ],
    skills: [],
  },
];
