# Un Assistant où le code décide, et le modèle local seulement trie et papote

On voulait un Assistant (Gally) capable de répondre en langage naturel aux questions sur le parcours, sans trahir la règle du site : rien n'est exposé qui ne vienne du Corpus. Un banc d'essai a mesuré des modèles légers exécutés dans le navigateur avec WebLLM, sur 40 questions de parcours, de contrôle et pièges. Il a montré que ces modèles se trompent de Route environ une fois sur deux, et qu'une réponse rédigée par eux invente, même quand ses citations sont formellement valides.

On a donc décidé que **le code décide de tout ce qui touche au parcours**.
- Un Lexique construit depuis l'API et des mots-clés traduisent la question en appel d'une Route. Le code seul en route 25 sur 30, sans erreur.
- L'Aperçu navigue vers cet appel réel.
- Des règles surlignent les Faits qui répondent.
- Tous les textes de Gally sur le parcours sont fixes.

Un modèle local, **Qwen3-1.7B** (980 Mo, Mode Complet, facultatif), ne fait que deux choses :
- **trier** les questions que le code n'a pas routées : Route de repli contrainte par une grammaire, refus fixe, ou papotage. Il le fait à 14/14 sur le banc ;
- **papoter** en tant que chatte, avec une réponse filtrée par le code et signalée comme ne venant pas du CV.

L'Assistant n'obtient le Corpus que par l'API, comme le Rendu Humain (ADR 0001).

## Considered Options

- **Le modèle choisit la Route et rédige une Synthèse citée.** Au mieux 11/20 appels justes avec Qwen3-1.7B. Le sens des réponses est faux malgré des citations valides : « Non, je ne parle pas anglais » ; et sans Faits, une carrière inventée.
- **Un modèle plus gros (Qwen3-4B).** 16/20, mais 2,5 Go à télécharger et 20 à 60 s par réponse sur une machine moyenne. La Synthèse reste imparfaite.
- **Un modèle intermédiaire (~350 Mo) pour les machines modestes.** Il route aussi bien grâce au code, mais ne sait pas trier (6/14) : les sujets sensibles finissent sur `/profile`.
- **Une API de LLM distante.** Elle contredit la promesse « rien ne quitte votre navigateur » et ajoute un coût et une clé.
- **Aucun LLM.** C'est le Mode Simple. Il est conservé comme mode par défaut, mais sans tri ni papotage.

## Consequences

- **Deux modes.** Le Mode Simple fonctionne partout, même sans WebGPU. Le Mode Complet est recommandé selon les capacités de la machine (WebGPU, mobile, mémoire, économie de données, limites de l'adaptateur) et confirmé par le visiteur. Si le chargement échoue, Gally revient au Mode Simple.
- **Seuils de la recommandation.** Le Mode Complet n'est recommandé que si l'adaptateur WebGPU offre au moins 1 Gio de `maxBufferSize` et de `maxStorageBufferBindingSize`. Ce sont les valeurs que web-llm demande d'abord. En dessous, il se replie sur les valeurs par défaut de WebGPU (256 et 128 Mio) : Qwen3-1.7B peut encore se charger, mais la machine est modeste. L'option reste alors proposée, sans être mise en avant. S'y ajoutent : pas de mobile, `deviceMemory` d'au moins 8 Gio ou inconnu, pas d'économie de données.
- **Une entité devinée n'est jamais montrée.** Si le tri choisit un identifiant (`id`, `skill`) que le Lexique n'a pas trouvé dans la question, le modèle l'a deviné : « As-tu travaillé chez Google ? » menait à une Expérience au hasard. Gally répond alors que le CV n'en parle pas et montre la liste complète.
- **Aucun texte libre ne porte sur Alexandra.** Les Faits ne sont pas traduits : en anglais, ils restent en français avec une mention, tant que le Corpus n'est pas traduit.
- **Le Lexique dépend du Corpus.** Une nouvelle Compétence, un nouvel employeur ou un nouveau Projet y entre automatiquement. Les mots-clés de rubriques et de domaines sont écrits à la main.
- **Évaluation hors CI.** La CI n'a pas WebGPU. Le vrai modèle est donc évalué par un script rejouable (`pnpm eval:gally`) à chaque changement de modèle, de prompt ou de Lexique. Les tests automatiques utilisent un faux moteur.
- **Versions épinglées.** Le Mode Complet dépend de `@mlc-ai/web-llm`, épinglé à 0.2.85, et des poids publiés par mlc-ai sur Hugging Face, téléchargés à l'activation.
