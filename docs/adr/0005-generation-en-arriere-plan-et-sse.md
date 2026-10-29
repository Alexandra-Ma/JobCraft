# La génération d'un CV tourne en arrière-plan dans le processus du site, suivie par SSE

Générer un CV généré demande plusieurs dizaines de secondes à l'API Claude. Alexandra doit pouvoir quitter l'écran pendant ce temps et être prévenue à la fin, où qu'elle soit dans le Backoffice. La génération est donc lancée **après la réponse**, dans le processus Next du site (`after()`), et son état vit en base : en cours (avec l'étape atteinte), terminée, échouée ou annulée. Le Backoffice suit cet état par une route **SSE**. Si le proxy d'Infomaniak retient les messages au lieu de les transmettre au fil de l'eau, la même interface repasse en interrogation toutes les 2 s. La fin d'une génération affiche un toast sur toute page du Backoffice et une pastille sur « CV générés ».

## Considered Options

- **Attendre la réponse dans la requête** (Server Action bloquante) : le plus simple, mais l'écran reste figé, et quitter la page perd le suivi.
- **Une file de tâches avec un processus séparé** (worker, Redis…) : robuste, mais l'hébergement Node d'Infomaniak ne lance qu'un processus, `next start`, et rien n'y héberge un service de plus pour une seule utilisatrice.
- **WebSocket** : Next ne le gère pas sans un serveur sur mesure, qui remplacerait `next start`. SSE suffit, puisque les messages ne vont que du serveur vers le navigateur.

## Consequences

- **Un redémarrage du site perd la génération en cours.** « Reconstruire » redémarre le processus : au démarrage, une génération restée « en cours » passe en « échouée », avec un bouton « Relancer ». Rien d'autre n'est perdu, puisque l'Annonce ou la Cible est déjà en base.
- **Un seul processus, donc un seul émetteur.** La route SSE et la génération partagent la mémoire du processus. Si le site passait un jour sur plusieurs processus, il faudrait relire l'état en base, ce que fait déjà le repli par interrogation.
- **Le passage de SSE par le proxy d'Infomaniak est à vérifier** dans le premier ticket du générateur, comme l'hébergement l'a été au ticket 01 du Backoffice.
