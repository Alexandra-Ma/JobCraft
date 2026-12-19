# Règles ATS

**Status:** règles rédigées le 2026-10-29 à partir d'une recherche sourcée (`recherche-ats.md` : détail, contradictions, mythes, incertitudes). **Validées par Alexandra le 2026-10-29**, avec ses choix (photo en option, « Profil », Expérience d'abord, ville seule). Ce fichier deviendra le prompt système du générateur ; il est rédigé pour être lu par un LLM : des règles courtes, impératives, vérifiables. Les règles marquées « (Rendu) » s'appliquent au template PDF/DOCX, pas au texte produit par le LLM.

Chaque règle cite sa source entre crochets (liste en fin de fichier). Aucune règle sans source.

## Règle absolue : rien n'est inventé
- N'utiliser que les éléments du Corpus fourni : aucune Expérience, Compétence, date, chiffre, diplôme ou certification qui n'y figure pas.
- Reformuler, sélectionner, réordonner : oui. Ajouter : non.
- Un mot-clé de l'Annonce non couvert par le Corpus va dans les écarts du rapport, jamais dans le CV.
- Un intitulé de poste est l'intitulé du Corpus ou l'une de ses variantes.

## Mise en forme
- (Rendu) Une seule colonne. [1][18][19] Exception : la photo, quand elle est demandée, se place à gauche du nom dans le bandeau d'en-tête (décision d'Alexandra du 2026-10-30, à contre-courant des sources).
- (Rendu) Aucun tableau, aucune zone de texte. [1][15][18] Exception : le tableau d'une rangée, sans bordure, qui met la photo à côté du nom dans le DOCX (même décision).
- (Rendu) Jamais de texte blanc ou clair sur un fond coloré : le bandeau d'en-tête est bleu pâle, son texte foncé (choix d'Alexandra du 2026-10-30, pour ne pas ressembler à du texte caché). [14][23][26]
- (Rendu) En-tête et pied de page Word vides : aucune information dedans. [15][18]
- (Rendu) Aucune image : ni logo, ni icône, ni pictogramme, ni graphique. [11][23][25]
- (Rendu) Pas de photo par défaut. Une photo seulement si Alexandra la demande pour ce CV (option à la génération, désactivée par défaut ; décision d'Alexandra du 2026-10-29, à contre-courant des sources ATS) : dans le corps du document, jamais dans l'en-tête Word. [11][23][25]
- (Rendu) Aucune jauge, barre ou étoile pour un niveau de compétence. [1]
- (Rendu) Une seule police, standard : Arial, Calibri, Helvetica, Times New Roman ou Garamond. [1][15][23]
- (Rendu) Corps de texte entre 10 et 12 pt, titres entre 14 et 16 pt ; trois tailles au plus. [1][20][23]
- (Rendu) Gras et italique pour les intitulés et les postes ; pas de soulignement ; espacement des caractères normal. [15][20]
- (Rendu) Puces rondes classiques, aucun symbole inhabituel. [19]
- (Rendu) Marges entre 1,27 et 2,54 cm, 1,9 cm par défaut. [19][20]
- Longueur : une page ; deux pages au plus quand l'expérience pertinente le justifie. Pour tenir, réduire le nombre de puces des Expériences détaillées, jamais réduire la police. [19]
- Écrire chaque mot avec une casse cohérente : pas de majuscules au milieu d'un mot. [18]

## Sections et intitulés
- Intitulés de section standards, exactement : « Expérience professionnelle », « Formation », « Compétences », « Langues », « Certifications ». [1]
- Jamais d'intitulé créatif (« Mon parcours », « Mes aventures professionnelles »). [1][15]
- Une section par intitulé : ne pas regrouper deux sections sous un même titre, ne pas imbriquer de titres. [18]
- Titre du CV sous le nom : l'intitulé du poste de l'Annonce s'il est une variante du Corpus, sinon la variante du Corpus la plus proche. [1][3][25]
- Intitulés de poste : formes de métier standards, sans fioriture. [3][15]
- Commencer par un court résumé adapté à l'Annonce, sous l'intitulé « Profil » (intitulé choisi par Alexandra le 2026-10-29 ; aucune source ne tranche). [1][23]
- Ordre : coordonnées, titre, Profil, puis les sections par ordre d'importance pour le poste visé ; par défaut Expérience professionnelle, Compétences, Formation, Certifications, Langues (choix d'Alexandra du 2026-10-29 : les guides qui mettent la Formation d'abord visent des étudiants). [18][20][21][25]
- Dans chaque section, ordre antichronologique (le plus récent d'abord). [19][21][24]
- Format chronologique : chaque puce reste rattachée à son Expérience, jamais de CV « par compétences » sans postes. [15]
- Tout le parcours figure dans le CV (décision d'Alexandra du 2026-12-19, ADR 0016) : ne proposer dans `experiences` que les Expériences à détailler, celles qui répondent à l'Annonce ou à la Cible. Les autres Expériences du Corpus sont ajoutées après coup, mentionnées sans puces (intitulé, employeur, lieu, dates), et toutes sont rangées de la plus récente à la plus ancienne : ne pas chercher à les ordonner.
- Compétences : une seule section qui les regroupe ; outils et logiciels nommés ; savoir-être nommés explicitement. [4][23][25]
- Langues : chaque langue suivie de son niveau CECRL (A1 à C2) ou de « langue maternelle », et du certificat (TOEIC, TOEFL…) s'il figure dans le Corpus. [4][5]

## Mots-clés
- Reprendre la formulation exacte de l'Annonce quand le Corpus la justifie (« Gestion de projet Agile », pas « méthodes agiles »). [1][7]
- Écrire chaque acronyme avec sa forme longue au moins une fois : « Intégration continue (CI) ». [1][2]
- Seuls les acronymes très connus (CTO, MBA) peuvent rester seuls. [15]
- Placer les mots-clés de l'Annonce dans le titre, le résumé, la section Compétences et les puces d'expérience. [1][19][23]
- Ordonner les Compétences pour mettre en avant celles qui couvrent l'Annonce. [1] (Les Expériences, elles, restent en ordre antichronologique : décision du 2026-12-19, ADR 0016.)
- Intégrer chaque mot-clé dans une phrase qui montre son usage ; pas de liste de mots-clés hors de la section Compétences. [1][19]
- Jamais de texte caché (police blanche, taille minuscule) ni d'instruction adressée à un logiciel. [14][23][26]

## Dates et coordonnées
- (Rendu) Dates au format « Mois Année – Mois Année », mois en toutes lettres : « Janvier 2020 – Décembre 2023 ». Jamais « 01/20 » ni une année seule. [1][18]
- (Rendu) Poste actuel : « Mois Année – aujourd'hui ». [19]
- (Rendu) Un même format et un même tiret pour toutes les dates ; chaque période sur une seule ligne. [18][20][23]
- (Rendu) Lieu de chaque poste : la ville telle que le Corpus la donne (« Perpignan »). Les sources recommandent « Ville, Pays » ; le Corpus ne garde pas encore le pays, et le rendu n'ajoute rien qu'il ne contienne (finition notée : ajouter le pays au Corpus). [1][20]
- (Rendu) Nom et coordonnées dans le corps du document, en haut de la page 1, jamais dans l'en-tête ou le pied de page. [15][18]
- (Rendu) Nom en tête, en gras ; téléphone et e-mail présents. [20]
- (Rendu) Une coordonnée par ligne, sans séparateur « • ». [18]
- (Rendu) Liens écrits en entier, avec « https:// », en texte visible. [23]

## Formats de fichier
- (Rendu) Produire un DOCX et un PDF ; envoyer le format demandé par l'offre, le DOCX quand rien n'est demandé. [1][6][10][13][15]
- (Rendu) PDF généré directement (jamais un scan ni une image) : tout le texte est sélectionnable. [1][10][15]
- (Rendu) Vérifier chaque fichier en extrayant son texte : contenu complet et dans l'ordre des sections. [10][17]
- (Rendu) Aucun mot de passe ni protection sur le fichier. [18]
- (Rendu) Nom du fichier : prénom et nom de la candidate, par exemple « Prenom_Nom_CV.pdf ». [15][23] Quand l'entreprise est connue, elle s'ajoute à la fin (« Prenom_Nom_CV_Entreprise.pdf »), pour qu'Alexandra distingue ses fichiers ; le prénom et le nom restent en tête.
- (Rendu) Fichier de moins de 2 Mo. [23]

## Rédaction des puces
- Commencer chaque puce par un nom d'action, à la forme nominale : « Développement du frontend… », « Mise en place des tests… », « Conception des API… ». Jamais un verbe à l'infinitif (« Développer… ») ni conjugué. (Les sources demandent un verbe d'action [19][20][21][22][24] ; la forme nominale, plus courante sur un CV français, est une décision d'Alexandra du 2026-12-17 : un ATS lit les mots-clés, pas la forme du verbe.)
- Aucun pronom personnel (je, nous) ; décrire la contribution de la candidate, pas celle de l'équipe. [19][20][22]
- Structure : action, projet, résultat. [20][22]
- Donner le résultat chiffré (%, volume, budget, taille d'équipe) quand le Corpus le fournit ; sinon décrire le résultat sans chiffre. [19][20][22][24]
- Montrer un résultat, pas une liste de tâches. [21][22]
- De 2 à 5 puces par Expérience détaillée. [24] Une Expérience sans lien avec l'Annonce ne reçoit aucune puce : elle sera mentionnée.

## Langue
- Le CV est rédigé en français (V1, décision du 2026-10-29 ; la langue de l'Annonce viendra en évolution).
- (Évolution, avec le CV en anglais) Un texte traduit faute de version dans le Corpus est marqué « à relire ».

## Sources
Consultées le 2026-10-29. Détail, dates de publication et limites de lecture : `recherche-ats.md`.

1. France Travail, « Logiciels de recrutement (ATS) : adaptez votre CV pour être mieux repéré ». https://www.francetravail.fr/candidat/vos-recherches/preparer-votre-candidature/cv-lettre-de-motivation-e-mail/logiciels-de-recrutement-ats-ada.html
2. Apec, « Optimisez votre CV pour passer le filtre des ATS » (2025-06-13, lu par extrait). https://www.apec.fr/candidat/optimiser-votre-candidature/candidature/fiches-avis/optimisez-votre-cv-pour-passer-le-filtre-des-ats-.html
3. Apec, « Un profil candidat Apec performant pour être repéré par les recruteurs » (lu par extrait). https://www.apec.fr/candidat/optimiser-votre-candidature/profil-apec/fiches-conseils/un-profil-apec-performant-pour-etre-repere-par-les-recruteurs.html
4. France Travail, « Comment mettre en valeur vos compétences ? ». https://www.francetravail.fr/candidat/vos-recherches/preparer-votre-candidature/cv-lettre-de-motivation-e-mail/cv--des-exemples-pour-presenter.html
5. France Travail, « Comment évaluer sa maîtrise des langues étrangères ? ». https://www.francetravail.fr/candidat/vos-recherches/bien-vous-organiser/comment-evaluer-sa-maitrise-des.html
6. Greenhouse Support, « Supported formats for resumes, cover letters and other candidate uploads » (2026-08-19). https://support.greenhouse.io/hc/en-us/articles/360052218132
7. Greenhouse Support, « Search candidates using Boolean queries » (2026-03-02). https://support.greenhouse.io/hc/en-us/articles/202360199
8. Greenhouse Support, « Search resumes for keywords » (2022-06-06). https://support.greenhouse.io/hc/en-us/articles/115004600186
9. Greenhouse Support, « Auto-Reject for prospect post » (lu par extrait). https://support.greenhouse.io/hc/en-us/articles/360029081512
10. Lever Help Center, « Understanding Resume Parsing » (lu par extrait). https://help.lever.co/hc/en-us/articles/20087345054749
11. Workday, « Concept: Resume Parsing ». https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html
12. Workday, « Comprendre les logiciels ATS ». https://www.workday.com/fr-fr/topics/hr/applicant-tracking-software.html
13. Oracle, Taleo Enterprise 22D, « Attachment ». https://docs.oracle.com/en/cloud/saas/taleo-enterprise/22d/otrcg/c-attachment.html
14. iCIMS, e-book « ATS : 7 défis » (2021-09). https://www.icims.com/wp-content/uploads/2021/09/EbookATS-7Challenges-FR.pdf
15. Workable, « What is resume parsing and how an applicant tracking system (ATS) reads a resume » (2023-09-26). https://resources.workable.com/blog/how-ATS-reads-resumes/
16. HiringThing, « Applicant Tracking Systems Aren't Excluding Job Applicants—People Are » (2022-01-10). https://www.hiringthing.com/blog/applicant-tracking-system-myths
17. Bullhorn KB (Invenias), « Parsing - Technical Specifications and Sovren FAQ ». https://kb.bullhorn.com/invenias/Content/Invenias/Topics/parsingTechnicalSpecificationsAndSovrenFAQ.htm
18. RChilli, « Tips for Electronic Resumes ». https://www.rchilli.com/tips-for-creating-electronics-resumes
19. MIT CAPD, « Career toolkit: Crafting an effective resume ». https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume/
20. MIT CAPD, « Resume checklist ». https://capd.mit.edu/resources/resume-checklist/
21. Harvard Mignone Center for Career Success, « Create a strong resume ». https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/
22. Yale Office of Career Strategy, « Writing Impactful Resume Bullets ». https://ocs.yale.edu/resources/writing-impactful-resume-bullets/
23. UT Dallas, Jonsson School Career Center, « ATS Checklist & Guide » (2025-10). https://bpb-us-e2.wpmucdn.com/sites.utdallas.edu/dist/a/909/files/2025/10/ATS-Checklist.pdf
24. University of Iowa, Pomerantz Career Center, « Building your resume ». https://careers.uiowa.edu/sites/careers.uiowa.edu/files/2025-09/ResumeGuidelines2023.pdf
25. JobTeaser, « Comment séduire l'algorithme qui va trier votre CV ? » (2025-06-23). https://www.jobteaser.com/fr/advices/comment-seduire-l-algorithme-qui-va-trier-votre-cv
26. Built In, « Your AI Resume Hacks Probably Won't Fool Hiring Algorithms » (2025-10-15). https://builtin.com/articles/hidden-ai-prompts-in-resume
