# CV applicatif — Alexandra Masvidal

Application web qui présente le parcours professionnel et les réalisations d'Alexandra
Masvidal sous la forme d'une API documentée, dont chaque route est réellement appelable.

## Language

**Corpus**:
L'ensemble des faits vérifiés sur le parcours d'Alexandra, écrits et validés par elle.
Il contient des éléments publics et des éléments privés. Source unique de vérité : rien
n'est exposé publiquement qui ne vienne du Corpus public.
_Avoid_: base de connaissances, contenu, données, CV

**Visibilité**:
Le caractère public ou privé d'un élément ou d'un champ du Corpus. Ce qui est privé sert
à Alexandra (et à ses CV générés) mais n'est jamais exposé publiquement. À ne pas
confondre avec un contenu provisoire, qui est publié mais signalé comme tel.
_Avoid_: brouillon, caché, draft, masqué

**Backoffice**:
L'espace privé, réservé à Alexandra, où elle modifie le Corpus.
_Avoid_: admin, dashboard, CMS, back-office

**Fait**:
Une unité atomique du Corpus — une mission, une technologie, une date, un résultat —
identifiable individuellement par l'identifiant de son entité et son chemin dans celle-ci
(`elloha/missions/2`), donc citable et surlignable.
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

**Catégorie de Compétences**:
Un regroupement de Compétences, dans l'ordre où le site les présente (Frontend,
Backend, Outils…). Chaque Compétence appartient à une seule Catégorie de Compétences ;
Alexandra peut en créer, les renommer et les réordonner.
_Avoid_: catégorie (seul), groupe, famille, type, rubrique

**Nature d'une Catégorie de Compétences**:
Ce que sont les Compétences d'une Catégorie : du **savoir-faire**, qui doit être justifié
par des Expériences ou des Projets ; du **métier** ; ou des **langues**, qui ont un
niveau (CECRL). La Nature décide des règles, pas le nom de la Catégorie.
_Avoid_: type de catégorie, genre

**Compétence orpheline**:
Une Compétence citée par aucune Expérience ni aucun Projet, donc sans rien pour la
justifier. Les Compétences d'une Catégorie de nature métier ou langues n'en sont jamais.
_Avoid_: compétence inutilisée, compétence isolée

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

**Habillage**:
La présentation de tout le site, choisie par le visiteur. Il en existe deux : **API**,
façon documentation d'API (commande `curl`, paramètres, choix du Rendu), et
**Portfolio**, façon site vitrine (bannière, menu en français, toujours en Rendu Humain).
À ne pas confondre avec un Rendu, qui ne concerne que l'Aperçu.
_Avoid_: style, mode, vue, profil, humain/technique

**Assistant**:
La fonction qui répond aux questions des visiteurs en pilotant l'API : il traduit la
question en appel d'une Route, fait naviguer l'Aperçu et surligne les Faits qui
répondent. Tout ce qu'il dit du parcours vient du Corpus, mot pour mot.
_Avoid_: bot, chatbot, IA, agent

**Gally**:
La forme de l'Assistant : une chatte rousse peinte, en bas de l'écran. On en
parle au féminin.
_Avoid_: mascotte, avatar

**Mode Simple** / **Mode Complet**:
Les deux façons dont l'Assistant fonctionne. En Mode Simple, le code seul route les
questions, partout et sans rien télécharger. Le Mode Complet ajoute un modèle de langage
local, que le visiteur choisit de télécharger, pour trier les questions que le code ne
sait pas router et pour le Papotage. À ne pas confondre avec un Rendu.
_Avoid_: léger/lourd, hors ligne/IA

**Lexique**:
Les entités du Corpus (Compétences, employeurs, Projets, domaines) que l'Assistant sait
repérer dans une question, construites à partir des réponses de l'API.
_Avoid_: dictionnaire, index, NER

**Papotage**:
La réponse libre de Gally à une question sans rapport avec Alexandra. Elle ne parle
jamais du parcours et elle est signalée comme ne venant pas du CV.
_Avoid_: chat, conversation, réponse IA

### Candidatures

**Annonce**:
Une offre d'emploi publiée par une entreprise, dont Alexandra garde le texte tel qu'il
était, parce que les offres disparaissent en ligne.
_Avoid_: offre, fiche de poste, job

**Plateforme**:
Le site où une Annonce est publiée ou trouvée : LinkedIn, Welcome to the Jungle, Indeed,
France Travail, le site carrière d'une entreprise… La liste s'allonge à mesure
qu'Alexandra en rencontre de nouvelles. Ce n'est pas le moyen par lequel elle postule.
_Avoid_: source, site, canal, job board

**Cible**:
Le poste visé, avec ses mots-clés, qui remplace une Annonce quand Alexandra prépare un CV
sans offre précise.
_Avoid_: profil cible, persona, objectif

**CV généré**:
Un CV adapté à une Annonce ou à une Cible, rédigé à partir du Corpus sans rien y ajouter.
Il est brouillon tant qu'il se modifie, puis figé quand il est prêt à partir. Un CV figé
se duplique en un nouveau brouillon, qui ne garde ni l'Annonce ni la Cible.
_Avoid_: CV ATS, CV personnalisé, version

**Écart**:
Un mot-clé de l'Annonce ou de la Cible qu'aucun Fait du Corpus ne justifie. Il est
signalé à Alexandra, jamais écrit dans le CV.
_Avoid_: manque, lacune, mot-clé manquant

**CV importé**:
Un CV fait en dehors de l'app, déposé en fichier pour pouvoir le joindre à des
Candidatures. Il est figé par nature.
_Avoid_: pièce jointe, CV manuel

**Candidature**:
Une démarche d'Alexandra auprès d'un destinataire : la réponse à une Annonce, une
candidature spontanée, ou la transmission d'un CV sur demande. Son statut dit où elle en est.
_Avoid_: postulation, application, dossier

**Journal**:
La suite datée de ce qui est arrivé à une Candidature ou à un CV (création, changements de
statut, CV figé…). On y ajoute, on n'y réécrit rien.
_Avoid_: historique, logs, audit
