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
Une offre d'emploi vue sur une Plateforme, dont Alexandra garde le texte, parce que les
offres disparaissent en ligne. Elle peut compléter ce texte quand il n'est qu'un extrait.
C'est le point de départ d'une réponse : une même offre vue sur deux Plateformes donne
deux Annonces.
_Avoid_: offre, fiche de poste, job

**Annonce à traiter**:
Une Annonce sur laquelle Alexandra n'a encore rien décidé.
_Avoid_: nouvelle, en attente, à postuler

**Annonce retenue**:
Une Annonce à laquelle Alexandra répond : elle a sa Candidature.
_Avoid_: liée, postulée, en candidature

**Annonce écartée**:
Une Annonce mise de côté pour l'instant, qu'Alexandra peut reprendre.
_Avoid_: archivée, en pause

**Annonce non retenue**:
Une Annonce qui ne correspond pas à la recherche d'Alexandra ; c'est définitif.
_Avoid_: abandonnée, rejetée

**Annonce expirée**:
Une Annonce dont l'offre n'est plus ouverte ; c'est définitif.
_Avoid_: périmée, fermée, close

**Motif**:
Ce qu'Alexandra note, si elle le veut, pour dire pourquoi elle écarte ou ne retient pas
une Annonce. Une Annonce n'a qu'un Motif, celui de son statut : il disparaît quand elle
est reprise, retenue ou expirée.
_Avoid_: raison, commentaire, note

**Intermédiaire**:
Celui qui publie une Annonce pour une autre entreprise sans en être l'employeur : cabinet,
chasseur de têtes, agence de recrutement ou d'intérim (« nous recherchons pour notre
client… »). L'entreprise de l'Annonce est alors celle où Alexandra travaillerait, souvent
tenue secrète. Une ESN ou une société de portage qui embauche elle-même n'en est pas
un : c'est l'employeur. Une Annonce sans Intermédiaire est un recrutement direct.
_Avoid_: recruteur, cabinet, agence

**Plateforme**:
Le site où une Annonce est publiée ou trouvée : LinkedIn, Welcome to the Jungle, Indeed,
France Travail, le site carrière d'une entreprise… La liste s'allonge à mesure
qu'Alexandra en rencontre de nouvelles. Ce n'est pas le moyen par lequel elle postule.
_Avoid_: source, site, canal, job board

**Profil de recherche**:
Un jeu de critères nommé (mots-clés, lieu, contrats, modes de travail, exclusions) et les
Plateformes où il s'applique, qui alimente les Annonces à traiter à chaque Recherche. Il
peut être mis en pause ; supprimé alors que des Annonces en viennent, il est archivé et
compte toujours dans les statistiques.
_Avoid_: Cible de recherche (une Cible est autre chose), alerte, filtre, requête, veille

**Mode de travail**:
Où le poste d'une offre se fait : en télétravail (entièrement ou presque à distance, avec
des venues ponctuelles au plus), hybride (des jours réguliers sur site, ou un télétravail
possible sans plus de précision) ou sur site (sans télétravail, sauf exception). Une offre
peut en proposer plusieurs, ou n'en dire aucun.
_Avoid_: remote, lieu de travail, modalité

**Recherche**:
Un passage sur tous les Profils de recherche actifs, qui interroge leurs Plateformes et
crée les Annonces à traiter. Elle est manuelle quand Alexandra la lance depuis le
Backoffice, job quand c'est le script (la tâche planifiée chaque matin, ou un terminal).
Une seule Recherche tourne à la fois.
_Avoid_: lancement, exécution, collecte, scrap

**Journal des recherches**:
La liste des Recherches des 90 derniers jours, avec leur type, les Plateformes
consultées, les Annonces créées et leur état (en cours, terminée, en échec, interrompue).
_Avoid_: historique, Journal (celui des Candidatures)

**Tâche planifiée**:
Un travail que le site lance seul chaque jour, à partir d'une heure de Paris : la
sauvegarde dès 3 h, la Recherche job dès 8 h. Une Tâche planifiée n'est lancée que si
elle n'a pas encore été faite ce jour-là, et au plus une fois par jour.
_Avoid_: cron, job (le type de Recherche), webcron, tâche de fond

**Connecteur**:
Ce qui permet à une Recherche d'interroger une Plateforme. Seule une Plateforme qui a
un Connecteur peut être choisie dans un Profil de recherche.
_Avoid_: scraper, intégration, robot

**Offre vue**:
Une offre qu'une Recherche a déjà rencontrée sur une Plateforme, importée en Annonce ou
rejetée (candidatures closes, mot ou entreprise exclus). Une Offre vue ne revient jamais.
_Avoid_: résultat, offre traitée, historique

**Date limite**:
Le dernier jour pour répondre à une Annonce, quand la Plateforme ou l'offre le dit.
_Avoid_: échéance, date d'expiration, validité

**Cible**:
Le poste visé, avec ses mots-clés, qui remplace une Annonce quand Alexandra prépare un CV
sans offre précise.
_Avoid_: profil cible, persona, objectif

**CV généré**:
Un CV adapté à une Annonce ou à une Cible, rédigé à partir du Corpus sans rien y ajouter.
Il est brouillon tant qu'il se modifie, puis figé quand il est prêt à partir. Un CV figé
se duplique en un nouveau brouillon, qui ne garde ni l'Annonce ni la Cible. Il montre tout
le parcours d'Alexandra : chaque Expérience du Corpus y figure, détaillée ou mentionnée.
_Avoid_: CV ATS, CV personnalisé, version

**Expérience détaillée**:
Dans un CV généré, une Expérience écrite avec ses puces, parce qu'elle répond à l'Annonce
ou à la Cible, ou parce qu'Alexandra l'a voulu.
_Avoid_: expérience pertinente, expérience principale

**Expérience mentionnée**:
Dans un CV généré, une Expérience réduite à son intitulé, son employeur, son lieu et ses
dates, sans puces. Elle n'a pas de lien direct avec l'Annonce, mais montre le parcours et
les reconversions d'Alexandra. Elle devient détaillée dès qu'elle reçoit une puce.
_Avoid_: autre expérience, poste secondaire, expérience annexe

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
Candidature spontanée, ou une Transmission. Son statut dit où elle en est.
_Avoid_: postulation, application, dossier

**Candidature spontanée**:
Une Candidature envoyée à un destinataire sans Annonce.
_Avoid_: candidature libre, démarche directe

**Transmission**:
L'envoi d'un CV sur demande (France Travail, un cabinet, le réseau), suivi comme une
Candidature mais qui n'en est pas une : elle ne compte pas dans les statistiques.
_Avoid_: envoi, partage, candidature sur demande

**Relance**:
Un message d'Alexandra pour avoir des nouvelles d'une Candidature envoyée ; une
Candidature peut en compter plusieurs.
_Avoid_: rappel, suivi

**Journal**:
La suite datée de ce qui est arrivé à une Candidature ou à un CV (création, changements de
statut, CV figé…). On y ajoute, on n'y réécrit rien.
_Avoid_: historique, logs, audit

**Lettre de motivation**:
Le texte long qu'Alexandra joint à une Candidature quand l'offre le demande, en PDF. Une
Candidature en a une au plus. Ce qu'elle dit du parcours vient du Corpus, ce qu'elle dit
de la motivation vient d'Alexandra.
_Avoid_: lettre d'accompagnement, cover letter, LM

**Message d'accompagnement**:
Le texte court qu'Alexandra copie dans le champ d'une Plateforme ou dans le corps d'un
e-mail pour présenter sa Candidature. Une Candidature en a un au plus, indépendant de sa
Lettre de motivation. À ne pas confondre avec une Relance, qui vient après l'envoi.
_Avoid_: message, mot d'accompagnement, e-mail de candidature

**Précisions**:
Ce qu'Alexandra écrit pour une Candidature donnée avant de faire rédiger sa Lettre de
motivation ou son Message d'accompagnement : ce qu'elle sait de l'entreprise, ce qu'elle
veut dire, une consigne pour cette fois. À ne pas confondre avec les notes d'une
Candidature, qui restent privées et ne servent pas à la rédaction.
_Avoid_: brief, prompt, contexte, notes

**Consignes de rédaction**:
Les préférences de forme d'Alexandra (ton, vouvoiement, formules à bannir, signature)
qui valent pour toutes ses Lettres de motivation et tous ses Messages d'accompagnement.
Elles s'ajoutent aux règles de l'app sans pouvoir les contredire.
_Avoid_: prompt, prompt système, paramètres

**Lettre modèle**:
Une lettre qu'Alexandra a écrite elle-même et qu'elle donne en exemple de sa voix. Son
style est imité, son contenu n'est jamais repris.
_Avoid_: template, exemple, gabarit

**Passage à compléter**:
L'endroit d'une Lettre de motivation ou d'un Message d'accompagnement où rien ne
justifiait une phrase : il est signalé à Alexandra au lieu d'être inventé, et c'est elle
qui l'écrit. Un texte qui en garde un ne se télécharge pas et ne se copie pas.
_Avoid_: trou, placeholder, à remplir
