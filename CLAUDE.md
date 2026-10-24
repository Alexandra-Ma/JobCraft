# Conventions du projet

## Langue

Le code s'écrit en anglais : noms (variables, fonctions, fichiers, composants), commentaires, noms de branches (`feat/share-preview`), messages de commit. Les termes du domaine définis dans [GLOSSARY.md](GLOSSARY.md) (Corpus, Habillage, Rendu…) gardent leur nom du glossaire, comme des noms propres. Le contenu affiché au visiteur, le glossaire, les ADR, les specs et les tickets restent en français.

Le code existant est en grande partie en français : écris en anglais ce que tu ajoutes, sans renommer l'existant hors du périmètre de la tâche.

## Code

- **Mobile first** : les classes Tailwind sans préfixe visent le mobile, `sm:`/`md:`/`lg:` ajoutent le reste. Vérifie chaque écran à 320 px de large.
- **React / Next** : Server Components par défaut, `"use client"` seulement sur la feuille interactive ; données et métadonnées côté serveur. Les API de Next 16 diffèrent de tes souvenirs : la doc de référence est `node_modules/next/dist/docs/` (voir AGENTS.md).
- **TypeScript strict** : types déduits du schéma (`zod`) plutôt que redéclarés, aucune échappatoire (`any`, `as`, `!`) ; un cas impossible se modélise dans le type.

## Nouvelle fonctionnalité

Quand une nouvelle fonctionnalité est demandée, commence par un grilling avant d'écrire du code :

1. **Grilling** (skill `grilling`) jusqu'à ce que chaque branche de l'arbre de décision soit tranchée. En chemin, utilise le skill `domain-modeling` pour mettre à jour [GLOSSARY.md](GLOSSARY.md) et ajouter un ADR dans `docs/adr/` pour chaque décision difficile à défaire.
2. **Spec** dans `.scratch/<fonctionnalite>/spec.md`.
3. **Tickets** tracer bullets dans `.scratch/<fonctionnalite>/issues/NN-<sujet>.md`, chacun déclarant ce qui le bloque (modèle : `.scratch/habillage/`).
4. **Documentation** : mets à jour le README et la doc concernée dans le même ticket que le code qu'elle décrit.

C'est terminé quand le glossaire, les ADR, la spec et les tickets sont écrits et validés par Alexandra. On ne code qu'ensuite, ticket par ticket.
