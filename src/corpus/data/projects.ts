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

const screenshot = (
  filename: string,
  what: { fr: string; en?: string },
): Project["screenshots"][number] => ({
  src: `/images/projects/${filename}`,
  alt: what,
});

export const projects: CorpusInput["projects"] = [
  {
    id: "ce-site",
    title: { fr: "Ce site", en: "This site" },
    tagline: {
      fr: "Un CV présenté comme une API documentée, sur lequel chaque Route est réellement appelable.",
      en: "A resume presented as a documented API, in which each route can actually be called.",
    },
    status: "in-progress",
    period: { start: "2026-10" },
    role: fr("Conception et développement"),
    setting: { label: { fr: "Projet personnel", en: "Personal project" } },
    context: fr(
      "Refaire mon CV avec mon portfolio de façon ludique, tout en montrant ma créativité et mon savoir faire",
    ),
    contribution: fr(
      "Conception de l'API et de son contrat OpenAPI, de l'interface façon documentation d'API et des trois Rendus (JSON, YAML, Humain) ; implémentation d'un chatbot 'Gally' avec un LLM embarqué dans le navigateur ; tests et intégration continue.",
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
      {
        title: fr("Un assistant IA dans le navigateur"),
        body: fr(
          "Gally facilite la navigation pour répondre aux questions sur mon CV, avec son petit caractère !",
        ),
      },
    ],
    result: fr(
      "Cette magnifique application qui vous résume mon parcours et mes projets.",
    ),
    screenshots: [
      screenshot("alex-api.png", { fr: "l'Aperçu du Profil en Rendu Humain" }),
    ],
    links: [{ kind: "code", label: "Code source", url: repositoryUrl }],
    draft: true,
  },
  {
    id: "refonte-saas-elloha",
    title: fr("Refonte du SaaS elloha"),
    tagline: todo("ce que la refonte change pour les utilisateurs d'elloha"),
    status: "live",
    period: { start: "2025-03" },
    role: fr("Développeuse frontend"),
    team: { fr: "10 développeurs" },
    setting: { experience: "elloha" },
    context: {
      fr: "Refonte du monolithe .NET en un ensemble de projets avec des API .NET et des applications clientes Next.js et React.js plus modernes, avec de nouvelles fonctionnalités, de meilleures performances, et l'intégration croissante de l'IA pour les hébergeurs.",
    },
    contribution: {
      fr: "Intégration des écrans du backoffice en Next.js et du moteur de réservation externe en React.js, participation à l'élaboration des nouvelles features et rédaction de leurs spécifications en relation avec l'équipe produit (ajout de suppléments) ",
    },
    skills: ["nextjs", "react", "typescript", "playwright", "vitest"],
    challenges: [
      {
        title: { fr: "Un moteur de réservation léger, intégrable partout" },
        body: {
          fr: "Le moteur s'intègre en widget sur les sites des hébergeurs comme sur ceux qu'ils créent depuis le backoffice. Sans besoin de référencement, il devait surtout être rapide et sans friction, là où l'ancien était lent et peu clair. J'en ai posé toute l'architecture en React (routage, contextes, hooks), pensée pour rester simple à faire évoluer.",
        },
      },
      {
        title: { fr: "La recherche multichambre" },
        body: {
          fr: "Un séjour du 12 au 26 octobre pour 8 personnes dans 3 chambres : il faut répartir les voyageurs dans chaque chambre choisie, calculer le prix par personne ou par combinaison selon l'hébergement, et suivre le stock des chambres et options mises au panier tel que l'API le renvoie. J'ai isolé cette logique dans un contexte dédié au panier, avec ses hooks, et dans des services de calcul des montants et des disponibilités : le parcours reste clair pour le voyageur.",
        },
      },
      {
        title: fr("L'enchaînement des paiements"),
        body: fr(
          "Le moteur encaisse par carte via Stripe, PayZen, Payzone et Paybox, mais aussi par ANCV et carte cadeau. L'assurance annulation n'est pas payée à l'hébergeur mais à elloha, qui la propose pour tous ses prestataires : le voyageur enchaîne donc deux paiements. Après chaque paiement réussi, il faut traiter le retour du prestataire de paiement, interroger l'API pour vérifier l'état de la réservation et afficher le paiement suivant. J'ai centralisé ces états dans un contexte dédié, avec ses hooks, qui tient le voyageur informé en temps réel.",
        ),
      },
      {
        title: fr("Un moteur de réservation express pour les activités"),
        body: fr(
          "Pour les prestataires qui vendent des activités, le moteur de réservation du backoffice était trop contraignant : un client à renseigner obligatoirement, et aucun encaissement possible quand le plan tarifaire imposait un prépaiement par lien de paiement. J'ai intégré, d'après les maquettes, un moteur express : vente anonyme sans saisie de client, encaissement direct, pavé façon calculatrice pour tablette et téléphone, et liste des arrivées sur la même page, sans navigation.",
        ),
      },
      {
        title: { fr: "Un socle outillé et documenté" },
        body: {
          fr: "Tests, CI, automatisations et documentation font partie de l'application dès sa structure. Des skills Claude Code s'appuient sur la documentation générée pour que chaque développeur fasse évoluer le moteur de la même manière.",
        },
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
