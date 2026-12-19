# La lettre cite le Corpus pour le parcours et signale ce qu'elle ignore

Une Lettre de motivation ne se contrôle pas comme un CV généré. Un CV ne contient que des faits, et chacune de ses puces cite les Faits dont elle vient. Une lettre contient aussi de la motivation et des phrases sur l'entreprise, qui ne sont pas dans le Corpus. Le 2026-12-19, nous avons décidé d'un garde-fou en deux parties, valable aussi pour le Message d'accompagnement :

- **Le parcours** : toute affirmation sur le parcours d'Alexandra cite ses Faits, comme une puce de CV. Un paragraphe qui parle du parcours sans Fait existant est écarté.
- **La motivation et l'entreprise** : elles ne viennent que de l'Annonce et des Précisions. Quand ni l'une ni les autres ne donnent de quoi écrire, le texte porte un **Passage à compléter** au lieu d'une phrase inventée.

Ce contrôle se fait **à la rédaction seulement**. Ensuite le texte appartient à Alexandra : elle le retouche librement, et l'app ne suit plus quel Fait justifie quelle phrase.

## Considered Options

- **Le garde-fou du CV, tel quel** (tout cite un Fait) : il interdirait la motivation, qui est la raison d'être d'une lettre, ou pousserait à ranger des motivations dans le Corpus, qui ne contient que des faits vérifiés.
- **Aucun garde-fou, relecture par Alexandra** : c'est ce que font les générateurs du marché. Le modèle comble alors les vides par des formules (« passionnée par vos valeurs ») ou par des faits plausibles mais faux, dans un texte qu'Alexandra signe.
- **Suivre les Faits après chaque retouche** : il faudrait découper un texte libre en phrases, les rattacher à des Faits et refaire le lien à chaque frappe. Fragile, coûteux, et sans rapport avec le risque : une phrase qu'Alexandra écrit elle-même n'a pas à être vérifiée.
- **Bloquer la rédaction sans Précisions** : Alexandra devrait écrire avant de voir. Le Passage à compléter lui montre ce qui manque, à l'endroit où cela manque.

## Consequences

- **La garantie est plus faible que pour le CV.** On vérifie qu'un paragraphe cite des Faits qui existent, pas que sa formulation leur est fidèle mot pour mot, et plus rien n'est vérifié après une retouche. Le rapport des Faits utilisés le dit à Alexandra.
- **Un Passage à compléter est un marqueur dans le texte**, `[À compléter : …]`, reconnu à sa seule écriture. Le remplacer par une phrase le fait disparaître ; l'effacer aussi.
- **Tant qu'il en reste un, le PDF et la copie sont refusés.** Une lettre partie avec un marqueur dedans est la pire erreur possible ici. Passer la Candidature à « envoyée » avertit sans bloquer, car Alexandra peut avoir renoncé à la lettre.
- **Sans Précisions, une lettre a toujours un Passage à compléter** pour la motivation : c'est voulu, et dit à côté du champ.
- **Les Consignes de rédaction et les Lettres modèles ne peuvent pas lever ce garde-fou** : les règles sont dans un fichier versionné (`docs/regles-lettre.md`), hors des Réglages.
- **La recherche d'entreprise automatique**, prévue à la suite, devra passer par ce même garde-fou : ce qu'elle rapporte sera montré à Alexandra comme des Précisions proposées, à valider, et non écrit directement dans la lettre.
