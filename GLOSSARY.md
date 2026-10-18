# CV applicatif — Alexandra Masvidal

Application web qui présente le parcours professionnel et les réalisations d'Alexandra
Masvidal sous la forme d'une API documentée, dont chaque route est réellement appelable.

## Language

**Corpus**:
L'ensemble des faits vérifiés sur le parcours d'Alexandra, écrits et validés par elle.
Source unique de vérité : rien n'est exposé par l'application qui ne vienne du Corpus.
_Avoid_: base de connaissances, contenu, données, CV

**Fait**:
Une unité atomique du Corpus — une mission, une technologie, une date, un résultat —
identifiable individuellement et donc citable.
_Avoid_: entrée, item, élément, chunk

**Expérience**:
Un poste occupé par Alexandra : un employeur, une période, des missions. Toute son
histoire professionnelle en fait partie, tech ou non ; son **domaine** (tech, juridique,
immobilier…) la situe sans la hiérarchiser.
_Avoid_: job, poste, emploi, mission (une mission est une partie d'une Expérience)

**Projet**:
Une réalisation qu'on peut montrer (capture, démo ou code). Un travail qui ne peut pas
être montré reste une mission d'une Expérience, même s'il est important. Son **statut**
dit honnêtement où il en est : en ligne, livré mais non déployé, ou en cours.
_Avoid_: création, réalisation, portfolio, app

**Compétence**:
Un savoir-faire nommé (une technologie, une méthode…), qui tire sa
crédibilité des Expériences et Projets où il a été mis en œuvre.
_Avoid_: skill, techno, outil, mot-clé

**Route**:
Une ressource de l'API exposant une partie du Corpus (le profil, les expériences, les
compétences…), réellement appelable par n'importe quel client.
_Avoid_: endpoint, page, section, onglet

**Aperçu**:
Le panneau qui montre la réponse de la Route sélectionnée, telle qu'elle a été obtenue
par un vrai appel à l'API.
_Avoid_: preview, résultat, panneau de droite

**Rendu**:
La façon dont l'Aperçu présente une réponse. Il en existe trois : **JSON** et **YAML**,
destinés aux développeurs, et **Humain**, mis en forme et illustré pour un lecteur
non technique.
_Avoid_: format, vue, mode
