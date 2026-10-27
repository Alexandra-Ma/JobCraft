import type { CorpusInput, Localized } from "../../../src/corpus/schema.ts";
import { repositoryUrl } from "../../../src/site.ts";
import { fr, image } from "./helpers.ts";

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
    role: { fr: "Conception et développement", en: "Design and development" },
    setting: { label: { fr: "Projet personnel", en: "Personal project" } },
    context: {
      fr: "Refaire mon CV avec mon portfolio de façon ludique, tout en montrant ma créativité et mon savoir faire",
      en: "Rebuild my resume and portfolio in a playful way, while showing my creativity and know-how",
    },
    contribution: {
      fr: "Conception de l'API et de son contrat OpenAPI, de l'interface façon documentation d'API et des trois Rendus (JSON, YAML, Humain) ; implémentation d'un chatbot 'Gally' avec un LLM embarqué dans le navigateur ; tests et intégration continue.",
      en: "Designed the API and its OpenAPI contract, the API-documentation-style interface and the three renderings (JSON, YAML, Human); built 'Gally', a chatbot running an in-browser LLM; tests and continuous integration.",
    },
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
        title: {
          fr: "Une vraie API, pas une maquette",
          en: "A real API, not a mockup",
        },
        body: {
          fr: "L'interface appelle l'API par HTTP comme n'importe quel client : la commande curl affichée est celle qui vient d'être exécutée.",
          en: "The interface calls the API over HTTP like any other client: the curl command on screen is the one that was just run.",
        },
      },
      {
        title: {
          fr: "Une seule source de vérité",
          en: "A single source of truth",
        },
        body: {
          fr: "Le schéma Zod du Corpus valide les données au build et génère la spécification OpenAPI : la documentation ne peut pas diverger de l'API.",
          en: "The Zod schema of the data validates it at build time and generates the OpenAPI specification: the documentation cannot drift from the API.",
        },
      },
      {
        title: {
          fr: "Deux publics, un même écran",
          en: "Two audiences, one screen",
        },
        body: {
          fr: "Les Rendus JSON et YAML servent les développeurs ; le Rendu Humain met la même réponse en forme pour les recruteurs.",
          en: "The JSON and YAML renderings serve developers; the Human rendering lays out the same response for recruiters.",
        },
      },
      {
        title: {
          fr: "Un assistant IA dans le navigateur",
          en: "An AI assistant in the browser",
        },
        body: {
          fr: "Gally facilite la navigation pour répondre aux questions sur mon CV, avec son petit caractère !",
          en: "Gally makes browsing easier by answering questions about my resume, with a personality of her own!",
        },
      },
    ],
    result: {
      fr: "Cette magnifique application qui vous résume mon parcours et mes projets.",
      en: "This wonderful app, which sums up my career and projects for you.",
    },
    screenshots: [
      screenshot("alex-api.png", {
        fr: "l'Aperçu du Profil en Rendu Humain",
        en: "the Profile preview in Human rendering",
      }),
    ],
    links: [{ kind: "code", label: "Code source", url: repositoryUrl }],
    draft: true,
  },
  {
    id: "refonte-saas-elloha",
    featured: true,
    title: { fr: "Refonte du SaaS elloha", en: "elloha SaaS rebuild" },
    tagline: {
      fr: "Un Saas avec des milliers d'utilisateurs modernisé et évolutif qui embarque des nouvelles features et un accompagnement plus adapté, dopé à l'IA.",
      en: "A SaaS used by thousands, modernized and scalable, with new features and better-tailored, AI-powered support.",
    },
    status: "live",
    period: { start: "2025-03" },
    role: { fr: "Développeuse frontend", en: "Frontend developer" },
    team: { fr: "10 développeurs", en: "10 developers" },
    setting: { experience: "elloha" },
    context: {
      fr: "Refonte du monolithe .NET en un ensemble de projets avec des API .NET et des applications clientes Next.js et React.js plus modernes, avec de nouvelles fonctionnalités, de meilleures performances, et l'intégration croissante de l'IA pour les hébergeurs.",
      en: "Rebuilding the .NET monolith into a set of projects with .NET APIs and more modern Next.js and React.js client apps, bringing new features, better performance and growing AI integration for accommodation providers.",
    },
    contribution: {
      fr: "Intégration des écrans du backoffice en Next.js et du moteur de réservation externe en React.js, participation à l'élaboration des nouvelles features et rédaction de leurs spécifications en relation avec l'équipe produit (ajout de suppléments) ",
      en: "Built the back-office screens in Next.js and the external booking engine in React.js, helped shape new features and wrote their specifications with the product team (add-ons, for example).",
    },
    skills: ["nextjs", "react", "typescript", "playwright", "vitest"],
    challenges: [
      {
        title: {
          fr: "Un moteur de réservation léger, intégrable partout",
          en: "A lightweight booking engine that embeds anywhere",
        },
        body: {
          fr: "Le moteur s'intègre en widget sur les sites des hébergeurs comme sur ceux qu'ils créent depuis le backoffice. Sans besoin de référencement, il devait surtout être rapide et sans friction, là où l'ancien était lent et peu clair. J'en ai posé toute l'architecture en React (routage, contextes, hooks), pensée pour rester simple à faire évoluer.",
          en: "The engine embeds as a widget on providers' own websites as well as on the sites they build from the back office. With no SEO requirements, it mainly had to be fast and frictionless, where the old one was slow and confusing. I laid out its whole React architecture (routing, contexts, hooks), designed to stay easy to evolve.",
        },
      },
      {
        title: {
          fr: "La recherche multichambre",
          en: "Multi-room search",
        },
        body: {
          fr: "Un séjour du 12 au 26 octobre pour 8 personnes dans 3 chambres : il faut répartir les voyageurs dans chaque chambre choisie, calculer le prix par personne ou par combinaison selon l'hébergement, et suivre le stock des chambres et options mises au panier tel que l'API le renvoie. J'ai isolé cette logique dans un contexte dédié au panier, avec ses hooks, et dans des services de calcul des montants et des disponibilités : le parcours reste clair pour le voyageur.",
          en: "A stay from October 12 to 26 for 8 guests in 3 rooms: guests must be split across each chosen room, the price computed per person or per combination depending on the property, and the stock of rooms and add-ons in the cart tracked as the API returns it. I isolated this logic in a dedicated cart context with its hooks, and in services that compute amounts and availability: the flow stays clear for the guest.",
        },
      },
      {
        title: {
          fr: "L'enchaînement des paiements",
          en: "Chained payments",
        },
        body: {
          fr: "Le moteur encaisse par carte via Stripe, PayZen, Payzone et Paybox, mais aussi par ANCV et carte cadeau. L'assurance annulation n'est pas payée à l'hébergeur mais à elloha, qui la propose pour tous ses prestataires : le voyageur enchaîne donc deux paiements. Après chaque paiement réussi, il faut traiter le retour du prestataire de paiement, interroger l'API pour vérifier l'état de la réservation et afficher le paiement suivant. J'ai centralisé ces états dans un contexte dédié, avec ses hooks, qui tient le voyageur informé en temps réel.",
          en: "The engine takes card payments through Stripe, PayZen, Payzone and Paybox, as well as holiday vouchers (ANCV) and gift cards. Cancellation insurance is not paid to the provider but to elloha, which offers it for all its providers, so the guest makes two payments in a row. After each successful payment, the engine must handle the payment provider's callback, query the API to check the booking status and show the next payment. I centralized these states in a dedicated context with its hooks, which keeps the guest informed in real time.",
        },
      },
      {
        title: {
          fr: "Un moteur de réservation express pour les activités",
          en: "An express booking engine for activities",
        },
        body: {
          fr: "Pour les prestataires qui vendent des activités, le moteur de réservation du backoffice était trop contraignant : un client à renseigner obligatoirement, et aucun encaissement possible quand le plan tarifaire imposait un prépaiement par lien de paiement. J'ai intégré, d'après les maquettes, un moteur express : vente anonyme sans saisie de client, encaissement direct, pavé façon calculatrice pour tablette et téléphone, et liste des arrivées sur la même page, sans navigation.",
          en: "For providers selling activities, the back-office booking engine was too restrictive: a customer had to be entered, and no payment could be taken when the rate plan required prepayment through a payment link. Working from the mockups, I built an express engine: anonymous sales with no customer details, direct payment, a calculator-style keypad for tablet and phone, and the arrivals list on the same page, with no navigation.",
        },
      },
      {
        title: {
          fr: "Un socle outillé et documenté",
          en: "A well-tooled, documented foundation",
        },
        body: {
          fr: "Tests, CI, automatisations et documentation font partie de l'application dès sa structure. Des skills Claude Code s'appuient sur la documentation générée pour que chaque développeur fasse évoluer le moteur de la même manière.",
          en: "Tests, CI, automation and documentation are built into the application's structure from the start. Claude Code skills rely on the generated documentation so that every developer evolves the engine the same way.",
        },
      },
    ],
    result: {
      fr: "Refonte livrée et en production. La migration de plusieurs milliers d'hébergeurs de l'ancienne plateforme vers la nouvelle est en cours. Les partenaires publics du tourisme, en France comme à l'étranger (notamment en Belgique), ont salué la nouvelle version.",
      en: "The rebuild is delivered and in production. Several thousand providers are being migrated from the old platform to the new one. Public tourism partners, in France and abroad (notably in Belgium), have praised the new version.",
    },
    screenshots: [
      screenshot("elloha.png", {
        fr: "Ecran de réservation interne",
        en: "Internal booking screen",
      }),
      screenshot("elloha1.png", {
        fr: "Moteur de réservation externe et site personnalisé",
        en: "External booking engine and custom website",
      }),
      screenshot("elloha2.png", {
        fr: "Planning et canaux de vente",
        en: "Availability calendar and sales channels",
      }),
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
    title: {
      fr: "Générateur de sites pour agents immobiliers KW",
      en: "Website generator for KW real estate agents",
    },
    tagline: {
      fr: "Branché sur la solution métier de KW, un nouvel agent obtenait en trois clics, avec ses identifiants habituels, un site vitrine personnalisable et bien référencé, avec tous ses biens à vendre.",
      en: "Connected to KW's business software, it gave a new agent, in three clicks and with their usual login, a customizable, well-ranked showcase website listing all their properties for sale.",
    },
    status: "live",
    role: {
      fr: "Développeuse fullstack : API Symfony et application Next.js",
      en: "Full-stack developer: Symfony API and Next.js application",
    },
    team: { fr: "3 à 4 développeurs", en: "3 to 4 developers" },
    setting: { experience: "gdd-keller-williams" },
    context: {
      fr: "Les agents de la franchise Keller Williams gèrent leur activité dans une solution métier fournie par le réseau : leurs informations, leurs mandats, les photos et descriptions de leurs biens, leurs clients. Il leur manquait un site vitrine. Un nouveau commercial indépendant devait pouvoir être visible en ligne dès son arrivée, sans compétence technique et sans coût en plus de sa franchise. Les agences avaient besoin du même outil.",
      en: "Keller Williams franchise agents run their business in software provided by the network: their details, listings, property photos and descriptions, and clients. What they lacked was a showcase website. A new independent agent needed to be visible online from day one, with no technical skills and at no cost beyond the franchise fee. Agencies needed the same tool.",
    },
    contribution: {
      fr: "Au sein d'une équipe de 3 à 4 développeurs, j'ai participé à la création d'une API Symfony avec une base de données MongoDB, branchée sur celle de la solution métier, et d'une application Next.js qui servait à la fois le backoffice et les sites publics, le tout sous Docker avec Traefik. Nous avons aussi développé un backoffice interne pour suivre les demandes des agents et les statistiques du service : nombre de sites créés, nombre de biens en publicité. Depuis son backoffice, l'agent personnalisait son site (bannières, titres des sections, couleurs, présentation de l'agence), y ajoutait des widgets et des outils de suivi, et choisissait de partager ou non ses offres. Les sites comprenaient des pages imposées (accueil, recherche de biens, à propos, agence, estimateur), un formulaire de contact présenté comme un chatbot sur toutes les pages, et des fonctionnalités payantes comme le blog.",
      en: "In a team of 3 to 4 developers, I helped build a Symfony API with a MongoDB database, connected to the business software's own database, and a Next.js application serving both the back office and the public websites, all running on Docker with Traefik. We also built an internal back office to track agents' requests and service statistics: number of websites created, number of advertised properties. From their back office, agents customized their website (banners, section titles, colors, agency presentation), added widgets and tracking tools, and chose whether to share their listings. The websites included mandatory pages (home, property search, about, agency, valuation tool), a contact form presented as a chatbot on every page, and paid features such as the blog.",
    },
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
        title: {
          fr: "Plus de 3 000 sites, une seule application",
          en: "Over 3,000 websites, a single application",
        },
        body: {
          fr: "Chaque agent et chaque agence avait son propre site, mais tous tournaient sur la même application Next.js. L'agent choisissait un sous-domaine ou son propre nom de domaine. Traefik et les certificats wildcard aiguillaient chaque domaine vers l'application, qui affichait le site, la personnalisation et les biens de l'agent concerné. Ajouter un agent ne demandait donc aucun déploiement.",
          en: "Every agent and every agency had their own website, but all of them ran on the same Next.js application. Agents picked a subdomain or their own domain name. Traefik and wildcard certificates routed each domain to the application, which displayed the matching agent's website, customization and properties. Adding an agent therefore required no deployment.",
        },
      },
      {
        title: {
          fr: "Un backoffice sans nouveau mot de passe et un site créé en trois clics",
          en: "A back office with no new password, and a website in three clicks",
        },
        body: {
          fr: "Les pages authentifiées de l'application utilisaient la route d'authentification de la solution métier de Keller Williams : l'agent se connectait avec ses identifiants habituels. Aucun compte à créer, aucun mot de passe de plus à retenir : zéro friction pour des commerciaux qui ne sont pas des techniciens.",
          en: "The application's authenticated pages used the authentication route of Keller Williams' business software: agents signed in with their usual credentials. No account to create, no extra password to remember: zero friction for salespeople who are not tech-savvy.",
        },
      },
      {
        title: {
          fr: "Le partage des offres entre agents",
          en: "Listing sharing between agents",
        },
        body: {
          fr: "Chaque agent décidait depuis le backoffice de partager ou non ses offres. S'il acceptait, son site affichait aussi les biens de tous les agents ayant fait le même choix. Un nouveau commercial disposait ainsi d'un site riche en annonces dès le premier jour, ce qui renforçait aussi le référencement de tous les sites.",
          en: "Each agent decided from the back office whether to share their listings. If they opted in, their website also displayed the properties of every agent who made the same choice. A new agent thus had a website full of listings from day one, which also boosted the search ranking of every site.",
        },
      },
      {
        title: {
          fr: "Un estimateur gratuit en forme de chat",
          en: "A free valuation tool shaped as a chat",
        },
        body: {
          fr: "Sur chaque site, le visiteur pouvait faire estimer gratuitement son bien en répondant aux questions d'un chat. L'estimation croisait plusieurs sources : des API privées payantes comme Casafari et des données publiques. C'était un outil fiable pour le visiteur et une source de contacts vendeurs pour l'agent.",
          en: "On every website, visitors could get a free valuation of their property by answering a chat's questions. The valuation cross-referenced several sources: paid private APIs such as Casafari, and public data. It was a reliable tool for visitors and a source of seller leads for agents.",
        },
      },
    ],
    result: {
      fr: "Plus de 3 000 sites d'agents, plus ceux des agences, ont tourné sur la même application. Un nouveau commercial avait son site en ligne, référencé et rempli de biens en trois clics, compris dans ses frais de franchise. C'était un avantage que n'offraient pas les réseaux concurrents.",
      en: "Over 3,000 agent websites, plus the agencies' own, ran on the same application. A new agent had their website online, indexed and full of properties in three clicks, included in their franchise fees. Competing networks offered no such advantage.",
    },
    screenshots: [
      screenshot("kw8.png", {
        fr: "Site agent - bannière de la page d'accueil avec chat intégré (mock datas)",
        en: "Agent website - home page banner with built-in chat (mock data)",
      }),
      screenshot("kw7.png", {
        fr: "Site agent - accueil avec derniers biens et derniers posts (mock datas)",
        en: "Agent website - home page with latest properties and posts (mock data)",
      }),
      screenshot("kw6.png", {
        fr: "Site agent - détail d'une annonce (mock datas)",
        en: "Agent website - listing details (mock data)",
      }),
      screenshot("kw14.png", {
        fr: "Site agent - estimateur de bien immobilier (mock datas)",
        en: "Agent website - property valuation tool (mock data)",
      }),
      screenshot("kw15.png", {
        fr: "Dashboard agent - stats et derniers propects",
        en: "Agent dashboard - stats and latest leads",
      }),
      screenshot("kw9.png", {
        fr: "Dashboard agent - performances / vues des annonces (mock datas)",
        en: "Agent dashboard - listing performance / views (mock data)",
      }),
      screenshot("kw10.png", {
        fr: "Dashboard agent - paramétrage du partage des annonces (mock datas)",
        en: "Agent dashboard - listing sharing settings (mock data)",
      }),
      screenshot("kw11.png", {
        fr: "Dashboard agent - choix du style d'estimateur (mock datas)",
        en: "Agent dashboard - valuation tool style picker (mock data)",
      }),
      screenshot("kw12.png", {
        fr: "Dashboard agent - propection (mock datas)",
        en: "Agent dashboard - prospecting (mock data)",
      }),
      screenshot("kw13.png", {
        fr: "Dashboard agent - paramétrages du site agent (mock datas)",
        en: "Agent dashboard - agent website settings (mock data)",
      }),
      screenshot("kw5.png", {
        fr: "GDD dashboard - stats (mock datas)",
        en: "GDD dashboard - stats (mock data)",
      }),
      screenshot("kw2.png", {
        fr: "GDD dashboard - liste de tous les agents KW de France (mock datas)",
        en: "GDD dashboard - list of all KW agents in France (mock data)",
      }),
      screenshot("kw3.png", {
        fr: "GDD dashboard - suivi de la génération de lead par market center (mock datas)",
        en: "GDD dashboard - lead generation tracking by market center (mock data)",
      }),
      screenshot("kw4.png", {
        fr: "GDD dashboard - liste de tous les market center de France (mock datas)",
        en: "GDD dashboard - list of all market centers in France (mock data)",
      }),
      screenshot("kw1.png", {
        fr: "GDD dashboard - gestion de la suppression des données RGPD (mock datas)",
        en: "GDD dashboard - GDPR data deletion management (mock data)",
      }),
      screenshot("kw.png", {
        fr: "GDD dashboard - gestion des super utilisateurs (mock datas)",
        en: "GDD dashboard - super user management (mock data)",
      }),
    ],
    links: [],
    draft: undefined,
  },
  {
    id: "suivi-maraudes",
    title: {
      fr: "Application de suivi des maraudes",
      en: "Street outreach tracking app",
    },
    tagline: {
      fr: "Les accompagnants d'une association saisissent sur leur téléphone, pendant la tournée, les personnes rencontrées et l'aide apportée, puis en assurent un vrai suivi, là où des fichiers Excel ne le permettaient pas.",
      en: "A charity's outreach workers record the people they meet and the help provided on their phones during the round, then follow up properly, which Excel files did not allow.",
    },
    status: "delivered",
    role: {
      fr: "Conception et développement de bout en bout",
      en: "End-to-end design and development",
    },
    setting: { label: { fr: "Bénévolat", en: "Volunteering" } },
    context: {
      fr: "Une amie qui travaille dans le milieu associatif suivait les maraudes et l'accueil de son association dans des fichiers Excel : les personnes rencontrées, l'aide apportée (soins, nourriture, vêtements) et l'accompagnement administratif (aides au logement, droits sociaux). Remplir un tableur sur un téléphone pendant une tournée est pénible, et un tableur ne permet ni de retrouver une personne d'un passage à l'autre, ni de suivre l'avancement d'une démarche.",
      en: "A friend working in the nonprofit sector tracked her charity's street outreach and drop-in service in Excel files: the people met, the help provided (care, food, clothing) and administrative support (housing benefits, social rights). Filling in a spreadsheet on a phone during a round is tedious, and a spreadsheet can neither find a person again from one visit to the next nor track the progress of a case.",
    },
    contribution: {
      fr: "J'ai conçu et développé une application complète : une interface Next.js, une API Node.js / Express et une base PostgreSQL. Elle couvre la saisie des maraudes et de l'accueil, l'enregistrement des personnes rencontrées, le décompte des prestations délivrées et le suivi des démarches, avec une saisie pensée pour le téléphone, sur le terrain et depuis un bureau.",
      en: "I designed and built a complete application: a Next.js interface, a Node.js / Express API and a PostgreSQL database. It covers recording outreach rounds and drop-in visits, registering the people met, counting the services delivered and tracking cases, with data entry designed for the phone, in the field and from an office.",
    },
    skills: ["nextjs", "react", "nodejs", "express", "postgresql", "rest-api"],
    challenges: [
      {
        title: {
          fr: "Suivre une personne qui ne donne pas son nom",
          en: "Following up with someone who won't give their name",
        },
        body: {
          fr: "Les personnes rencontrées en maraude, souvent désorientées ou inquiètes, ne donnent pas toujours leur nom, ou pas en entier. Presque toutes les informations sont donc facultatives. Pour retrouver quelqu'un malgré tout, chaque maraude fige sa date et enregistre les accompagnants présents, un champ de remarque permet de décrire la personne, et les suivis sont rattachés à ces passages. Quand une personne se présente à l'accueil en disant avoir reçu une aide tel jour, on la retrouve dans la liste des personnes rencontrées ce jour-là, et un vrai suivi peut commencer.",
          en: "People met during outreach, often disoriented or worried, don't always give their name, or not in full. Almost every field is therefore optional. To find someone anyway, each round locks its date and records the workers present, a notes field lets workers describe the person, and follow-ups are linked to these visits. When someone comes to the drop-in service saying they received help on a given day, they can be found in the list of people met that day, and real follow-up can begin.",
        },
      },
      {
        title: {
          fr: "Une saisie pensée pour le terrain",
          en: "Data entry designed for the field",
        },
        body: {
          fr: "Les accompagnants saisissent pendant la tournée, debout, sur leur téléphone. L'interface remplace la grille d'un tableur par un parcours de saisie simple, adapté au mobile.",
          en: "Workers enter data during the round, standing up, on their phones. The interface replaces a spreadsheet grid with a simple, mobile-friendly entry flow.",
        },
      },
      {
        title: {
          fr: "Un suivi des démarches, étape par étape",
          en: "Step-by-step case tracking",
        },
        body: {
          fr: "Chaque prestation est classée (médical, social, logement, juridique) et chaque mesure a un état : en cours, terminée, refusée… Chaque changement d'état s'accompagne d'un commentaire. L'équipe sait ainsi où en est chaque démarche et pourquoi, ce que les fichiers Excel ne permettaient pas.",
          en: "Each service is categorized (medical, social, housing, legal) and each measure has a status: in progress, completed, rejected… Every status change comes with a comment. The team thus knows where each case stands and why, which the Excel files did not allow.",
        },
      },
      {
        title: {
          fr: "Ne pas tout tracer, et anonymiser les statistiques",
          en: "Not tracking everything, and anonymizing statistics",
        },
        body: {
          fr: "Les données concernent des personnes vulnérables. Nous avons choisi de ne pas tout enregistrer, et les statistiques sont entièrement anonymisées : elles montrent l'état du terrain sans jamais pouvoir fournir d'arguments à des discours discriminants ou racistes.",
          en: "The data concerns vulnerable people. We chose not to record everything, and statistics are fully anonymized: they show the situation on the ground without ever being able to feed discriminatory or racist rhetoric.",
        },
      },
    ],
    result: todo(
      "livrée au client, qui n'a pas encore finalisé et validé la production",
    ),
    screenshots: [
      screenshot("vigies.png", { fr: "Dashboard", en: "Dashboard" }),
      screenshot("vigies1.png", {
        fr: "Gestion du suivi d'une personne",
        en: "Managing a person's follow-up",
      }),
      screenshot("vigies2.png", {
        fr: "Liste des maraudes",
        en: "List of outreach rounds",
      }),
      screenshot("vigies3.png", {
        fr: "Maraude en cours - saisie d'une personne",
        en: "Round in progress - recording a person",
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
