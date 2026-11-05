# Les Tâches planifiées tournent dans le site, faute de cron

L'hébergement Node.js d'Infomaniak n'a pas de `crontab` (constaté par SSH le 2026-11-05 : `which crontab` ne trouve rien), et le planificateur de tâches du Manager ne s'applique qu'aux sites de la machine PHP. Pour que la sauvegarde et la Recherche job tournent chaque jour, c'est donc **le serveur Next du site qui les lance**. Au démarrage, `instrumentation.ts` démarre un planificateur, s'il est activé par `SCHEDULER=on` dans `.env.production`. Il vérifie au démarrage puis toutes les heures si une Tâche planifiée est due : l'heure de Paris a passé son heure (3 h pour la sauvegarde, 8 h pour la Recherche), la tâche n'a pas été faite aujourd'hui, et ce serveur ne l'a pas déjà tentée aujourd'hui. Il lance alors le script existant (`scripts/backup.ts` ou `scripts/search.ts`) dans un processus enfant, avec sa sortie dans `logs/` à côté de la base.

## Considered Options

- **Le `crontab` de la machine** : absent de l'offre Node.js ; Infomaniak ne le documente que pour le Serveur Cloud.
- **Le planificateur du Manager** (appel d'une URL protégée) : il ne propose que les domaines des sites PHP.
- **`node-cron` à heure fixe** : une exécution manquée pendant un redémarrage est perdue, et il faut un rattrapage au démarrage en plus. Une vérification horaire de « due et pas encore faite » couvre les deux cas avec une seule règle, sans dépendance.
- **Appeler les fonctions dans le processus du site** (comme la Recherche manuelle, ADR 0011) : un plantage ou une fuite de mémoire d'une tâche de plusieurs minutes toucherait le site ; le processus enfant exécute exactement le script qu'on lance à la main par SSH.
- **Un déclencheur externe** (pipeline planifié de la GitLab qui se connecte en SSH, service de cron en ligne) : il ajoute une machine, une clé SSH ou une route exposée, pour un résultat moins fiable que le serveur lui-même.

## Consequences

- **Une tâche ne tourne que si le site tourne.** Arrêté à l'heure prévue, il rattrape la tâche à son démarrage, ou à la vérification horaire suivante : jusqu'à une heure de retard.
- **« Faite aujourd'hui » se lit sur le disque et en base**, pas en mémoire : le dossier `backups/AAAA-MM-JJ` existe ; une Recherche commencée aujourd'hui après 8 h est terminée, même en échec, quel que soit son type. Une Recherche interrompue ne compte pas : elle est relancée au prochain démarrage, une fois son verrou expiré (ADR 0011).
- **Une tentative par jour au plus, par serveur** : une sauvegarde qui échoue n'est pas relancée toutes les heures. Elle l'est le lendemain, ou après un redémarrage.
- **Le processus enfant meurt avec le site** : un « reconstruire » pendant une Recherche l'interrompt, comme une Recherche manuelle.
- **Désactivé par défaut** : sans `SCHEDULER=on`, rien ne tourne en développement, en e2e ou sur une copie du site.
- **Une sauvegarde ratée ne se voit que dans `logs/backup.log`** ; l'échec d'une Recherche, lui, est dans le Journal des recherches.
