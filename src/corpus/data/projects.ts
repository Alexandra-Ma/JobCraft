import { repositoryUrl } from "@/site";
import type { CorpusInput, Localized } from "../schema";
import { fr, image } from "./helpers";

/** Texte à écrire par Alexandra : affiché tel quel, entre crochets. */
const todo = (hint: string) => fr(`[À rédiger : ${hint}]`);

const screenshot = (filename: string, what: Localized) =>
  image(`projects/${filename}`, what);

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
    featured: true,
    title: fr("Refonte du SaaS elloha"),
    tagline: fr(
      "Un Saas avec des milliers d'utilisateurs modernisé et évolutif qui embarque des nouvelles features et un accompagnement plus adapté, dopé à l'IA.",
    ),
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
    result: fr(
      "Refonte livrée et en production. La migration de plusieurs milliers d'hébergeurs de l'ancienne plateforme vers la nouvelle est en cours. Les partenaires publics du tourisme, en France comme à l'étranger (notamment en Belgique), ont salué la nouvelle version.",
    ),
    screenshots: [
      screenshot("elloha.png", { fr: "Ecran de réservation interne" }),
      screenshot("elloha1.png", {
        fr: "Moteur de réservation externe et site personnalisé",
      }),
      screenshot("elloha2.png", { fr: "Planning et canaux de vente" }),
    ],
    links: [
      { kind: "page", label: "Landing page", url: "https://elloha.com" },
      {
        kind: "page",
        label: "Ecran d'authentification",
        url: "https://admin.elloha.com",
      },
    ],
    draft: true,
  },
  {
    id: "generateur-sites-agents",
    title: fr("Générateur de sites pour agents immobiliers KW"),
    tagline: fr(
      "Branché sur la solution métier de KW, un nouvel agent obtenait en trois clics, avec ses identifiants habituels, un site vitrine personnalisable et bien référencé, avec tous ses biens à vendre.",
    ),
    status: "live",
    role: fr("Développeuse fullstack : API Symfony et application Next.js"),
    team: fr("3 à 4 développeurs"),
    setting: { experience: "gdd-keller-williams" },
    context: fr(
      "Les agents de la franchise Keller Williams gèrent leur activité dans une solution métier fournie par le réseau : leurs informations, leurs mandats, les photos et descriptions de leurs biens, leurs clients. Il leur manquait un site vitrine. Un nouveau commercial indépendant devait pouvoir être visible en ligne dès son arrivée, sans compétence technique et sans coût en plus de sa franchise. Les agences avaient besoin du même outil.",
    ),
    contribution: fr(
      "Au sein d'une équipe de 3 à 4 développeurs, j'ai participé à la création d'une API Symfony avec une base de données MongoDB, branchée sur celle de la solution métier, et d'une application Next.js qui servait à la fois le backoffice et les sites publics, le tout sous Docker avec Traefik. Nous avons aussi développé un backoffice interne pour suivre les demandes des agents et les statistiques du service : nombre de sites créés, nombre de biens en publicité. Depuis son backoffice, l'agent personnalisait son site (bannières, titres des sections, couleurs, présentation de l'agence), y ajoutait des widgets et des outils de suivi, et choisissait de partager ou non ses offres. Les sites comprenaient des pages imposées (accueil, recherche de biens, à propos, agence, estimateur), un formulaire de contact présenté comme un chatbot sur toutes les pages, et des fonctionnalités payantes comme le blog.",
    ),
    skills: [
      "nextjs",
      "react",
      "symfony",
      "rest-api",
      "mongodb",
      "docker",
      "traefik",
      "seo",
    ],
    challenges: [
      {
        title: fr("Plus de 3 000 sites, une seule application"),
        body: fr(
          "Chaque agent et chaque agence avait son propre site, mais tous tournaient sur la même application Next.js. L'agent choisissait un sous-domaine ou son propre nom de domaine. Traefik et les certificats wildcard aiguillaient chaque domaine vers l'application, qui affichait le site, la personnalisation et les biens de l'agent concerné. Ajouter un agent ne demandait donc aucun déploiement.",
        ),
      },
      {
        title: fr(
          "Un backoffice sans nouveau mot de passe et un site créé en trois clics",
        ),
        body: fr(
          "Les pages authentifiées de l'application utilisaient la route d'authentification de la solution métier de Keller Williams : l'agent se connectait avec ses identifiants habituels. Aucun compte à créer, aucun mot de passe de plus à retenir : zéro friction pour des commerciaux qui ne sont pas des techniciens.",
        ),
      },
      {
        title: fr("Le partage des offres entre agents"),
        body: fr(
          "Chaque agent décidait depuis le backoffice de partager ou non ses offres. S'il acceptait, son site affichait aussi les biens de tous les agents ayant fait le même choix. Un nouveau commercial disposait ainsi d'un site riche en annonces dès le premier jour, ce qui renforçait aussi le référencement de tous les sites.",
        ),
      },
      {
        title: fr("Un estimateur gratuit en forme de chat"),
        body: fr(
          "Sur chaque site, le visiteur pouvait faire estimer gratuitement son bien en répondant aux questions d'un chat. L'estimation croisait plusieurs sources : des API privées payantes comme Casafari et des données publiques. C'était un outil fiable pour le visiteur et une source de contacts vendeurs pour l'agent.",
        ),
      },
    ],
    result: fr(
      "Plus de 3 000 sites d'agents, plus ceux des agences, ont tourné sur la même application. Un nouveau commercial avait son site en ligne, référencé et rempli de biens en trois clics, compris dans ses frais de franchise. C'était un avantage que n'offraient pas les réseaux concurrents.",
    ),
    screenshots: [
      screenshot("kw8.png", {
        fr: "Site agent - bannière de la page d'accueil avec chat intégré (mock datas)",
      }),
      screenshot("kw7.png", {
        fr: "Site agent - accueil avec derniers biens et derniers posts (mock datas)",
      }),
      screenshot("kw6.png", {
        fr: "Site agent - détail d'une annonce (mock datas)",
      }),
      screenshot("kw14.png", {
        fr: "Site agent - estimateur de bien immobilier (mock datas)",
      }),
      screenshot("kw15.png", {
        fr: "Dashboard agent - stats et derniers propects",
      }),
      screenshot("kw9.png", {
        fr: "Dashboard agent - performances / vues des annonces (mock datas)",
      }),
      screenshot("kw10.png", {
        fr: "Dashboard agent - paramétrage du partage des annonces (mock datas)",
      }),
      screenshot("kw11.png", {
        fr: "Dashboard agent - choix du style d'estimateur (mock datas)",
      }),
      screenshot("kw12.png", {
        fr: "Dashboard agent - propection (mock datas)",
      }),
      screenshot("kw13.png", {
        fr: "Dashboard agent - paramétrages du site agent (mock datas)",
      }),
      screenshot("kw5.png", {
        fr: "GDD dashboard - stats (mock datas)",
      }),
      screenshot("kw2.png", {
        fr: "GDD dashboard - liste de tous les agents KW de France (mock datas)",
      }),
      screenshot("kw3.png", {
        fr: "GDD dashboard - suivi de la génération de lead par market center (mock datas)",
      }),
      screenshot("kw4.png", {
        fr: "GDD dashboard - liste de tous les market center de France (mock datas)",
      }),
      screenshot("kw1.png", {
        fr: "GDD dashboard - gestion de la suppression des données RGPD (mock datas)",
      }),
      screenshot("kw.png", {
        fr: "GDD dashboard - gestion des super utilisateurs (mock datas)",
      }),
    ],
    links: [],
    draft: undefined,
  },
  {
    id: "suivi-maraudes",
    title: fr("Application de suivi des maraudes"),
    tagline: fr(
      "Les accompagnants d'une association saisissent sur leur téléphone, pendant la tournée, les personnes rencontrées et l'aide apportée, puis en assurent un vrai suivi, là où des fichiers Excel ne le permettaient pas.",
    ),
    status: "delivered",
    role: fr("Conception et développement de bout en bout"),
    setting: { label: { fr: "Bénévolat", en: "Volunteering" } },
    context: fr(
      "Une amie qui travaille dans le milieu associatif suivait les maraudes et l'accueil de son association dans des fichiers Excel : les personnes rencontrées, l'aide apportée (soins, nourriture, vêtements) et l'accompagnement administratif (aides au logement, droits sociaux). Remplir un tableur sur un téléphone pendant une tournée est pénible, et un tableur ne permet ni de retrouver une personne d'un passage à l'autre, ni de suivre l'avancement d'une démarche.",
    ),
    contribution: fr(
      "J'ai conçu et développé une application complète : une interface Next.js, une API Node.js / Express et une base PostgreSQL. Elle couvre la saisie des maraudes et de l'accueil, l'enregistrement des personnes rencontrées, le décompte des prestations délivrées et le suivi des démarches, avec une saisie pensée pour le téléphone, sur le terrain et depuis un bureau.",
    ),
    skills: ["nextjs", "react", "nodejs", "express", "postgresql", "rest-api"],
    challenges: [
      {
        title: fr("Suivre une personne qui ne donne pas son nom"),
        body: fr(
          "Les personnes rencontrées en maraude, souvent désorientées ou inquiètes, ne donnent pas toujours leur nom, ou pas en entier. Presque toutes les informations sont donc facultatives. Pour retrouver quelqu'un malgré tout, chaque maraude fige sa date et enregistre les accompagnants présents, un champ de remarque permet de décrire la personne, et les suivis sont rattachés à ces passages. Quand une personne se présente à l'accueil en disant avoir reçu une aide tel jour, on la retrouve dans la liste des personnes rencontrées ce jour-là, et un vrai suivi peut commencer.",
        ),
      },
      {
        title: fr("Une saisie pensée pour le terrain"),
        body: fr(
          "Les accompagnants saisissent pendant la tournée, debout, sur leur téléphone. L'interface remplace la grille d'un tableur par un parcours de saisie simple, adapté au mobile.",
        ),
      },
      {
        title: fr("Un suivi des démarches, étape par étape"),
        body: fr(
          "Chaque prestation est classée (médical, social, logement, juridique) et chaque mesure a un état : en cours, terminée, refusée… Chaque changement d'état s'accompagne d'un commentaire. L'équipe sait ainsi où en est chaque démarche et pourquoi, ce que les fichiers Excel ne permettaient pas.",
        ),
      },
      {
        title: fr("Ne pas tout tracer, et anonymiser les statistiques"),
        body: fr(
          "Les données concernent des personnes vulnérables. Nous avons choisi de ne pas tout enregistrer, et les statistiques sont entièrement anonymisées : elles montrent l'état du terrain sans jamais pouvoir fournir d'arguments à des discours discriminants ou racistes.",
        ),
      },
    ],
    result: todo(
      "livrée au client, qui n'a pas encore finalisé et validé la production",
    ),
    screenshots: [
      screenshot("vigies.png", { fr: "Dashboard" }),
      screenshot("vigies1.png", { fr: "Gestion du suivi d'une personne" }),
      screenshot("vigies2.png", { fr: "Liste des maraudes" }),
      screenshot("vigies3.png", {
        fr: "Maraude en cours - saisie d'une personne",
      }),
    ],
    links: [
      {
        kind: "page",
        label: "Ecran d'authentification",
        url: "https://vigies.mv-dev.fr/",
      },
    ],
    draft: true,
  },
];
