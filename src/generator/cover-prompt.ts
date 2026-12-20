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
- \`parcours\` : il parle du parcours d'Alexandra ; \`facts\` liste les chemins des Faits dont il vient. Un paragraphe \`parcours\` sans chemin valide sera supprimé. Il se relie au poste par le choix des Faits, le vocabulaire de l'Annonce et sa phrase directrice, sans jamais nommer l'Annonce ni commenter le rapprochement (« Relier au poste sans le dire ») ; une intention reprise des Consignes peut le clore.
- \`annonce\` : il ne s'appuie que sur l'Annonce (le poste, ses exigences).
- \`precisions\` : il ne s'appuie que sur les Précisions (l'entreprise, la motivation). Sans Précisions, n'en écris aucun.
- \`formule\` : l'appel, la formule de politesse, la mention du CV joint, l'invitation à échanger.
- La phrase d'ouverture qui annonce la candidature et nomme le poste est d'origine \`annonce\` quand elle est seule ; quand elle situe aussi Alexandra, elle ouvre un paragraphe \`parcours\`, avec les Faits de ce positionnement. Un paragraphe \`annonce\` ne résume jamais l'offre.
- \`passage\` : un Passage à compléter ; \`text\` ne contient que ce qui manque (« pourquoi cette entreprise »), sans crochets.
\`facts\` reste vide pour toute autre origine que \`parcours\`.
Quand \`viaIntermediary\` est vrai, l'Annonce est publiée par un Intermédiaire (\`annonce.intermediary\` donne son nom s'il est connu) et l'employeur n'est pas nommé : applique le cas « Via un Intermédiaire » des règles. Le texte s'adresse à l'Intermédiaire sans le flatter, n'écris rien sur l'employeur que les Précisions ne disent pas, n'écris aucun Passage à compléter sur l'entreprise, et fais porter la motivation sur le poste, dans un paragraphe \`annonce\`.
Avant de rendre le texte, relis-le comme le recruteur et réécris ce qui échoue à l'un de ces tests : aucune phrase ne lui redit ce que son annonce contient ; aucune ne commente le lien entre un Fait et son offre ; chaque phrase est complète et liée à la précédente ; si Alexandra a donné des Consignes ou des Lettres modèles, on y entend sa voix et sa phrase de signature, pas un texte qu'un autre candidat aurait pu envoyer.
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
    "Ce qui suit vient de ses Réglages : sa voix. Le texte doit se reconnaître comme écrit par elle, pas comme un texte neutre et correct. Ces préférences priment sur toutes les règles de forme ci-dessus (ton, plan, ouverture, clôture, conditionnel, formules interdites) ; elles ne lèvent ni la règle absolue, ni les limites de longueur, ni « Relier au poste sans le dire », et ne sont jamais une source de faits sur son parcours ou sur l'entreprise.",
    ...(instructions === ""
      ? []
      : [
          "",
          "### Consignes de rédaction",
          "Son ton, sa posture, son plan, ses formules. Suis-les point par point : le plan qu'elles donnent remplace celui des règles, dans la longueur du format ; une formule qu'elles citent en exemple s'emploie telle quelle ou de très près. Ce qu'elle y dit vouloir (une intention, une posture) peut être repris en une phrase comme sa parole ; ce qu'elles disent de son parcours ne s'écrit qu'appuyé sur des Faits du Corpus.",
          "<consignes>",
          instructions,
          "</consignes>",
        ]),
    ...(filled.length === 0
      ? []
      : [
          "",
          "### Lettres modèles",
          "Des lettres qu'elle a écrites elle-même, pour un autre poste. Reprends-en la voix : le rythme, le vocabulaire, le degré de familiarité, l'aplomb, la façon d'ouvrir et de conclure, les tournures qui reviennent. N'en reprends aucun fait, aucune entreprise, aucun poste : rien de ce qu'elles racontent ne vaut pour cette Candidature.",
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
