# Le générateur de CV appelle l'API Claude derrière une interface `Fournisseur`

Le générateur de CV (étape 2) demande à un LLM d'adapter le Corpus à une Annonce ou à une Cible. Il appelle l'**API Claude côté serveur** (SDK Anthropic, clé `ANTHROPIC_API_KEY`, modèle choisi par une variable d'environnement, un Sonnet récent par défaut), mais seulement à travers une interface `Fournisseur` minimale : un prompt système, un contenu et un schéma en entrée, une sortie structurée en retour. Le reste de l'app ne connaît que cette interface. Les tests utilisent un faux fournisseur scripté, et aucun test n'appelle l'API réelle.

La sortie du LLM n'est jamais crue sur parole. Elle est validée par le schéma Zod du CV généré : une sortie invalide donne lieu à un seul nouvel essai, qui signale l'erreur au modèle. Elle passe ensuite par la fusion déterministe, qui rejette tout ce qui ne vient pas du Corpus (spec du générateur). Chaque génération enregistre le modèle utilisé et les tokens consommés. Le plafond de dépenses se règle dans la console Anthropic ; l'app n'a pas de compteur.

## Considered Options

- **Appeler le SDK Anthropic directement, sans interface** : moins de code au départ, mais les tests devraient simuler le SDK, et changer de fournisseur toucherait tout le générateur.
- **Brancher plusieurs fournisseurs d'emblée** (OpenAI, Gemini, Mistral, LLM open source) : utile pour comparer, mais chaque connecteur a sa façon de produire une sortie structurée, à tester et à maintenir, pour une seule utilisatrice qui n'en a pas encore besoin. C'est une évolution consignée dans `app-autonome/idees.md` (« Choisir son LLM »).
- **Un modèle local** (comme l'Assistant du site, ADR 0002) : rien ne sort de la machine, mais l'hébergement Node d'Infomaniak ne fait pas tourner de modèle, et la qualité de rédaction d'un CV demande un grand modèle.

## Consequences

- **Rien de propre à Claude ne sort du connecteur.** Le format de sortie structurée, le cache du prompt et le décompte des tokens restent dans le connecteur Claude ; l'interface ne parle que de prompt, de contenu, de schéma, de sortie, de modèle et de tokens. Un connecteur OpenAI (GPT, Codex), Gemini, Mistral, Infomaniak ou un LLM open source (servi par Ollama, vLLM ou une API compatible OpenAI) pourra s'ajouter sans toucher au générateur.
- **Le Corpus complet, privé compris, part chez Anthropic** à chaque génération : c'est le prix d'un grand modèle hébergé. Choisir un fournisseur (hébergé en Suisse, ou local) pour cette raison fera partie de l'évolution.
- **Le prompt système est `regles-ats.md`**, validé par Alexandra ; le cache du prompt réutilise les règles et le Corpus d'une génération à l'autre quand ils n'ont pas changé.
- **Sans clé**, le Backoffice l'indique au lieu de planter, et le reste du site fonctionne normalement.
