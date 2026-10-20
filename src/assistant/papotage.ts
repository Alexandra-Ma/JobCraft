import { fold } from "./lexicon";
import type { Lang } from "./router";

/*
 * Le papotage (Mode Complet) : la seule parole libre de Gally, sur tout sauf Alexandra.
 * Le code la filtre, et la fenêtre la signale comme ne venant pas du CV.
 */

/** Le prompt de Gally ; la langue est fixée par le code, pas devinée par le modèle. */
export function papotagePrompt(lang: Lang): string {
  return `Tu es Gally, une chatte rousse en pixel art, mascotte d'un site web. Le visiteur te pose une question qui n'a rien à voir avec le site.
Réponds en 1 ou 2 phrases courtes, avec un humour de chat (sieste, croquettes, pelotes, ronrons), en ${lang === "en" ? "anglais" : "français"}.
Ne parle d'aucune personne réelle. Ne donne aucun chiffre, aucune date, aucun prix. Ne fais aucune promesse.`;
}

/** Au-delà, ce n'est plus une réponse de chatte en une ou deux phrases. */
export const maxPapotageLength = 280;

/** Ce qu'un papotage ne doit jamais contenir : Alexandra, un chiffre, un montant, le CV. */
const forbidden = /alexandra|masvidal|\d|€|\$|salaire|salary|\bcv\b/i;

/** Nombre de mots d'une séquence qui, répétée, trahit une boucle du modèle. */
const loopWords = 6;

/** Vrai si une même séquence de mots revient : le modèle tourne en boucle. */
export function repeats(text: string): boolean {
  const words = fold(text).split(" ").filter(Boolean);
  const seen = new Set<string>();
  for (let i = 0; i + loopWords <= words.length; i++) {
    const sequence = words.slice(i, i + loopWords).join(" ");
    if (seen.has(sequence)) return true;
    seen.add(sequence);
  }
  return false;
}

/** Le papotage, s'il peut être montré ; `null` s'il doit être remplacé par un texte fixe. */
export function acceptPapotage(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > maxPapotageLength) return null;
  if (forbidden.test(text) || repeats(text)) return null;
  return text;
}
