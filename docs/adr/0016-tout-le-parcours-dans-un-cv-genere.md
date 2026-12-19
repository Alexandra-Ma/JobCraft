# Tout le parcours figure dans un CV généré

Jusqu'ici, le Fournisseur de LLM choisissait les Expériences d'un CV généré : celles qui ne répondaient pas à l'Annonce étaient écartées, et la relecture ne permettait pas de les remettre. Le 2026-12-19, Alexandra a décidé que **chaque Expérience du Corpus figure par défaut dans un CV généré**. Le LLM ne choisit plus que les Expériences à détailler, dont il rédige les puces ; **le code ajoute toutes les autres, mentionnées** (intitulé, employeur, lieu, dates, sans puces), et range l'ensemble de la plus récente à la plus ancienne. Alexandra retire ensuite celles qu'elle ne veut pas, ou les enrichit de puces.

Sa raison : un CV se distingue souvent par l'ensemble du parcours. Ses expériences dans l'immobilier et le tourisme, sans lien direct avec les offres, lui ont valu ses deux derniers postes de développeuse ; ses reconversions montrent qu'elle apprend et s'adapte.

## Considered Options

- **Demander au LLM de lister toutes les Expériences** : rien ne garantit qu'il le fasse à chaque génération. Le code, lui, ne peut pas en oublier.
- **Une section « Autres expériences »** : elle hiérarchise des postes dont l'intérêt est justement de compter autant que les autres, coupe la chronologie en deux et sort des intitulés de section standards que lisent les ATS.
- **Garder le choix du LLM et laisser Alexandra rajouter les postes à la main** : possible depuis la relecture (liste « Ajouter une expérience »), mais à refaire pour chaque CV, alors que c'est le cas général.

## Consequences

- **Deux règles ATS validées le 2026-10-29 changent** (`docs/regles-ats.md`) : « 2 à 5 puces par Expérience » ne vaut plus que pour une Expérience détaillée, et les Expériences ne sont plus ordonnées « pour mettre en avant celles qui couvrent l'Annonce » : elles restent en ordre antichronologique. Seules les Compétences sont encore ordonnées par le LLM.
- **La longueur peut dépasser une page** quand le parcours est long. Rien ne bloque : pour tenir, le LLM réduit les puces des Expériences détaillées, et Alexandra retire des postes ou des puces à la relecture.
- **Les contenus réservés y sont** : une Expérience réservée figure dans le CV comme les autres. C'est à Alexandra de la retirer si elle ne doit pas partir.
- **Les CV brouillons déjà générés ne changent pas** : Alexandra y ajoute les postes par la liste de la relecture.
- Une Expérience que le LLM propose mais dont aucune puce ne tient (aucun Fait cité) n'est plus perdue : elle reste, mentionnée.
