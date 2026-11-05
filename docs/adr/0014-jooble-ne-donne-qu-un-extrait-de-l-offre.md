# Jooble ne donne qu'un extrait de l'offre

Le 2026-11-05, Alexandra a obtenu une clé de l'API de Jooble, un agrégateur d'offres d'emploi. L'API (`POST https://fr.jooble.org/api/<clé>`) renvoie, pour chaque offre, un titre, un lieu, une entreprise, une date, la Plateforme d'origine (`source`), un lien `fr.jooble.org/jdp/…` ou `/desc/…` et un **extrait** d'environ 300 caractères. La page de l'offre sur Jooble est protégée par Cloudflare (403, « Just a moment… ») : on ne peut pas y lire le texte complet. Nous avons donc décidé que **le texte d'une Annonce Jooble n'est que cet extrait**, accompagné de la Plateforme d'origine. Alexandra ouvre le lien pour lire l'offre en entier. La Plateforme de l'Annonce est Jooble, puisque c'est là que l'offre a été trouvée.

## Considered Options

- **Renoncer à Jooble** : une Annonce sans texte complet sert moins à la Transmission et au CV adapté, mais Jooble rassemble des sites qu'aucun autre Connecteur ne couvre (Hellowork, pmejob, free-work…).
- **Lire la page de l'offre malgré Cloudflare** : contournement fragile, et contraire aux conditions de l'API.
- **Prendre le site d'origine comme Plateforme** : `source` n'est qu'un nom de domaine, la liste des Plateformes se remplirait de sites inconnus, et le lien reste celui de Jooble.

## Consequences

- **Le texte des Annonces Jooble restera court**, même si l'on trouve plus tard un moyen de lire l'offre : les Annonces déjà créées ne seront pas relues.
- **L'extrait dit rarement le Mode de travail ou le contrat.** Sur 50 offres du 2026-11-05, aucun extrait ne parlait de télétravail, et le champ `type` ne valait que « Temps plein » ou rien. Le LLM (ADR 0013) lit l'extrait, mais n'y trouve presque jamais rien.
- **L'exception « télétravail seul » ne vaut pas pour un extrait.** L'ADR 0013 écarte une offre muette sur son Mode de travail quand le Profil ne coche que le télétravail. Pour un Connecteur qui ne donne qu'un extrait, une offre muette est gardée : sinon presque toutes les offres Jooble seraient écartées, et une Offre vue ne revient jamais. Une offre dont l'extrait dit « sur site » ou « hybride » reste écartée. Alexandra trie le reste en ouvrant le lien. Le Journal des recherches montre combien d'Annonces Jooble arrivent, pour réviser ce choix si elles débordent.
- **Une même offre peut revenir sur deux Plateformes**, une fois par Jooble et une fois par LinkedIn ou France Travail. On garde la règle « une Annonce par Plateforme », sans rapprochement.
- **Jooble n'est proposé que si `JOOBLE_API_KEY` est défini**, comme France Travail avec ses identifiants.
