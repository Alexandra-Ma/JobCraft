# Un Journal append-only pour les Candidatures et les CV

La spec du suivi des candidatures ne gardait, pour chaque Candidature, que la date du dernier changement de statut. Alexandra veut des statistiques par période : Candidatures envoyées cette semaine, relancées ce mois-ci, entretiens obtenus… Une date unique ne le permet pas, car chaque changement efface le précédent. On tient donc un **Journal** : une table d'événements datés, liés à une Candidature ou à un CV (création, changement de statut, CV attaché, génération terminée, CV figé…). On y ajoute, on n'y réécrit rien. Le statut courant, les « jours sans nouvelle » et les statistiques s'en déduisent.

## Considered Options

- **Des colonnes de dates sur la Candidature** (date d'envoi, date de relance…) : simple, mais une deuxième relance écrase la première, et chaque nouvelle statistique demande une colonne.
- **Un historique de versions de toute la ligne** : il couvrirait aussi le Corpus, mais Alexandra a écarté l'historique du Corpus (ADR 0004), et des versions complètes se prêtent mal au comptage par période.

## Consequences

- **Chaque événement a deux dates** : la date déclarée (aujourd'hui par défaut, modifiable : « j'ai relancé hier »), qui sert aux statistiques, et l'heure réelle d'enregistrement.
- **Une seule suppression est permise** : annuler une erreur de clic dans les secondes qui suivent. Ensuite, on corrige par un nouveau changement de statut, qui est un nouvel événement.
- **Le Corpus n'a pas de Journal.** L'export JSON et les sauvegardes quotidiennes en tiennent toujours lieu.
- **L'import CSV crée des événements datés d'après le fichier**, pour que les statistiques passées restent justes.
