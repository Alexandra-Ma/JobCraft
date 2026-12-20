import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { coverTextKinds } from "@/corpus/cover-text-store";
import type { Corpus } from "@/corpus/schema";
import { corpusContext } from "./prompt";

/** What a letter or a message is written for: what changes from one writing to the next. */
export const coverMaterialSchema = z.object({
  format: z.enum(coverTextKinds),
  /** An answer to an Annonce, or a Candidature spontanée. */
  type: z.enum(["annonce", "spontanee"]),
  title: z.string().optional(),
  recipient: z.string().optional(),
  annonce: z
    .object({
      title: z.string(),
      company: z.string().optional(),
      plateforme: z.string().optional(),
      /** Its archived text; none for an Annonce imported without it. */
      text: z.string().optional(),
      /** The Intermédiaire who published the Annonce, when its name is known. */
      intermediary: z.string().optional(),
    })
    .optional(),
  /** The CV of the Candidature, when it is written: the same Expériences are relied on. */
  cv: z
    .object({ title: z.string(), experiences: z.array(z.string()) })
    .optional(),
  precisions: z.string(),
  /** The Annonce is published by an Intermédiaire: the employer is not named. */
  viaIntermediary: z.boolean().optional(),
  /** What Alexandra asks of this version only, when she has the text written again. */
  instruction: z.string().optional(),
});

export type CoverMaterial = z.infer<typeof coverMaterialSchema>;

let rules: string | undefined;

/** The writing rules validated by Alexandra: the system prompt (`docs/regles-lettre.md`). */
export function letterRules(): string {
  rules ??= readFileSync(
    join(process.cwd(), "docs", "regles-lettre.md"),
    "utf8",
  );
  return rules;
}

const task = `
## Ta tâche
Tu reçois le Corpus d'Alexandra, découpé en Faits : chaque Fait a un chemin (\`experiences/elloha/missions/2\`) et un texte. Puis la Candidature : son format (\`letter\` pour une Lettre de motivation, \`message\` pour un Message d'accompagnement), le poste, le destinataire, l'Annonce et son texte s'il y en a une, le CV qui l'accompagne s'il est rédigé (son intitulé, les Expériences qu'il détaille), les Précisions d'Alexandra et, parfois, une consigne pour cette version (\`instruction\`) : une préférence de forme ou d'angle, jamais une source de faits.
Rédige le texte en JSON, au format demandé : \`paragraphs\`, dans l'ordre du texte. Chaque paragraphe déclare son origine :
- \`parcours\` : il parle du parcours d'Alexandra ; \`facts\` liste les chemins des Faits dont il vient. Un paragraphe \`parcours\` sans chemin valide sera supprimé. Il peut, et doit le plus souvent, nommer l'exigence de l'Annonce ou le poste auquel ces Faits répondent : relier un Fait au poste ne change pas son origine.
- \`annonce\` : il ne s'appuie que sur l'Annonce (le poste, ses exigences).
- \`precisions\` : il ne s'appuie que sur les Précisions (l'entreprise, la motivation). Sans Précisions, n'en écris aucun.
- \`formule\` : l'appel, la formule de politesse, la mention du CV joint, l'invitation à échanger.
- La phrase d'ouverture qui annonce la candidature et nomme le poste est d'origine \`annonce\` ; elle peut ouvrir un paragraphe \`parcours\` quand la première preuve la suit.
- \`passage\` : un Passage à compléter ; \`text\` ne contient que ce qui manque (« pourquoi cette entreprise »), sans crochets.
\`facts\` reste vide pour toute autre origine que \`parcours\`.
Quand \`viaIntermediary\` est vrai, l'Annonce est publiée par un Intermédiaire (\`annonce.intermediary\` donne son nom s'il est connu) et l'employeur n'est pas nommé : applique le cas « Via un Intermédiaire » des règles. Le texte s'adresse à l'Intermédiaire sans le flatter, n'écris rien sur l'employeur que les Précisions ne disent pas, n'écris aucun Passage à compléter sur l'entreprise, et fais porter la motivation sur le poste, dans un paragraphe \`annonce\`.
Avant de rendre le texte, relis-le comme le recruteur : chaque phrase est complète, chaque Fait est relié au poste, aucune phrase ne tient en quelques mots, et le texte se lit d'un trait.
N'écris pas la signature : le code ajoute le prénom et le nom après la formule de politesse (et le téléphone, pour un message). Pour une lettre, n'écris ni l'en-tête, ni le destinataire, ni le lieu et la date, ni l'objet : le code les met en page ; commence à la formule d'appel.
`;

/** Heading of the content, read back by the demo Provider. */
export const candidatureHeading = "# La Candidature";

/** Alexandra's voice, from the Réglages: her Consignes de rédaction, her Lettres modèles. */
export type WritingVoice = {
  instructions: string;
  /** The Lettres modèles that are filled in. */
  models: string[];
};

/**
 * The voice, after the rules: preferences of form and examples of style, never a source
 * of content. Nothing when the Réglages are empty.
 */
function voiceSection(voice: WritingVoice | undefined): string {
  const instructions = voice?.instructions.trim() ?? "";
  const models = (voice?.models ?? []).map((model) => model.trim());
  const filled = models.filter(Boolean);
  if (instructions === "" && filled.length === 0) return "";
  return [
    "",
    "## Préférences d'Alexandra",
    "Ce qui suit vient de ses Réglages. Ce sont des préférences de forme et des exemples de style : elles ne changent aucune des règles ci-dessus, et ne sont jamais une source de faits.",
    ...(instructions === ""
      ? []
      : [
          "",
          "### Consignes de rédaction",
          "Ses préférences de forme (ton, formules à éviter, clôture). Suis-les tant qu'elles ne contredisent pas la règle absolue ni les limites de longueur.",
          "<consignes>",
          instructions,
          "</consignes>",
        ]),
    ...(filled.length === 0
      ? []
      : [
          "",
          "### Lettres modèles",
          "Des lettres qu'elle a écrites elle-même, pour un autre poste. Reprends-en la voix : le rythme, le vocabulaire, la façon d'ouvrir et de conclure. N'en reprends aucun fait, aucune entreprise, aucun poste, aucune phrase entière : rien de ce qu'elles racontent ne vaut pour cette Candidature.",
          ...filled.flatMap((model, index) => [
            `<lettre-modele numero="${index + 1}">`,
            model,
            "</lettre-modele>",
          ]),
        ]),
    "",
  ].join("\n");
}

/** The system prompt, the context (the Corpus) and the content (the Candidature). */
export function buildCoverPrompt(
  corpus: Corpus,
  material: CoverMaterial,
  voice?: WritingVoice,
): { system: string; context: string; content: string } {
  return {
    system: `${letterRules()}\n${voiceSection(voice)}${task}`,
    context: corpusContext(corpus),
    content: `${candidatureHeading}\n${JSON.stringify(material)}`,
  };
}
