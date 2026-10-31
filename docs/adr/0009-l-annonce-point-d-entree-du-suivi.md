# L'Annonce, point d'entrée du suivi des candidatures, une par Plateforme

La spec du suivi (2026-10-19, révisée le 2026-10-29) partait de la Candidature : une offre repérée devenait une Candidature « à postuler », et l'Annonce n'était qu'un texte archivé derrière un CV généré. Au grilling du 2026-10-31, Alexandra a renversé l'ordre pour suivre son parcours réel : repérer une offre, décider, préparer un CV, postuler. L'**Annonce** devient le point d'entrée. Elle s'ajoute seule, sans génération, avec un statut à elle : **à traiter**, **retenue** (dès qu'elle a sa Candidature, une seule), **écartée** (statuts vivants), **non retenue** et **expirée** (statuts morts, définitifs). Depuis une Annonce, on génère ou choisit un CV et on crée la Candidature, qui commence « à envoyer » ou « envoyée ».

Un recruteur publie souvent la même offre sur plusieurs Plateformes, et Alexandra doit répondre sur chacune. Une même offre vue sur deux Plateformes donne donc **deux Annonces, chacune avec sa Candidature** : le doublon, c'est le même lien, ou la même entreprise et le même poste sur la même Plateforme. Une Annonce semblable sur une autre Plateforme est seulement signalée.

## Considered Options

- **Partir de la Candidature** (la spec d'avant) : une offre qu'on ne retient pas finissait en Candidature « abandonnée » et faussait le suivi ; trier des offres reçues en masse (l'import automatique, plus tard) n'avait pas de place.
- **Une Annonce par offre, avec plusieurs Plateformes** : un seul statut et des statistiques par offre, mais chaque envoi sur une Plateforme a sa propre vie (relances, réponse) et le modèle se compliquait avant d'avoir de vrais cas. Le regroupement d'Annonces sœurs en une même offre est consigné dans `finitions.md`, à trancher à l'usage.

## Consequences

- **L'Annonce est partagée**, sans copie, entre les CV générés pour elle et sa Candidature ; le poste et l'entreprise d'une réponse se lisent sur l'Annonce. Elle ne se supprime que si plus rien n'y renvoie, et une Candidature empêche de supprimer son CV et son Annonce.
- **Les statistiques comptent chaque Candidature** : trois envois de la même offre sur trois Plateformes font trois Candidatures envoyées, et le taux d'entretien en est un peu sous-estimé tant que les Annonces sœurs ne sont pas liées.
- **Le statut d'une Annonce n'a pas de Journal** (ADR 0006) : seuls son statut courant et la date de son dernier changement sont gardés.
- **Les Candidatures spontanées et les Transmissions** n'ont pas d'Annonce : elles se créent depuis les Candidatures.
