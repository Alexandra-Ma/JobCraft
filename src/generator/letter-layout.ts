import type { Corpus } from "@/corpus/schema";
import { fileNameOf } from "./cv-layout";

/**
 * What stands above the text of a Lettre de motivation, laid out by code like the CV:
 * the banner of the Profil, who it goes to, where and when it is written, its object.
 */
export type LetterHead = {
  name: string;
  title: string;
  /** One per line: e-mail, phone, links written in full. */
  contacts: string[];
  /** The company, or the Intermédiaire when the Annonce has one. */
  recipient?: string;
  /** « Lyon, le 19 décembre 2026 ». */
  placeAndDate: string;
  object: string;
};

/** What a letter is addressed from: the Candidature and its Annonce. */
export type LetterAim = {
  type: "annonce" | "spontanee";
  title?: string;
  recipient?: string;
  /** The Intermédiaire of the Annonce: the letter goes to it, not to the employer. */
  intermediary?: string;
  /** The text of the Annonce, where its reference is read. */
  annonceText?: string;
};

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/**
 * The reference an Annonce gives for its offer (« Réf. : DEV-2026-12 »), if it does:
 * a token with a digit, after « réf » or « référence ».
 */
export function annonceReference(text: string): string | undefined {
  const found =
    /\br[ée]f(?:[ée]rence)?(?:\s+de\s+l['’]offre)?\s*\.?\s*[:n°#]*\s*([A-Za-z0-9][A-Za-z0-9_\-/.]{2,30})/i.exec(
      text,
    )?.[1];
  const reference = found?.replace(/[.\-/_]+$/, "");
  return reference && /\d/.test(reference) ? reference : undefined;
}

/** The object of the letter: the job answered, or a Candidature spontanée. */
export function letterObject(aim: LetterAim): string {
  if (aim.type === "spontanee") {
    return aim.title
      ? `Candidature spontanée, ${aim.title}`
      : "Candidature spontanée";
  }
  const reference = aim.annonceText
    ? annonceReference(aim.annonceText)
    : undefined;
  return `Candidature au poste de ${aim.title ?? "…"}${reference ? ` (réf. ${reference})` : ""}`;
}

/** The head of a letter written on `date` (today in Paris, for a letter still to send). */
export function letterHead(
  corpus: Corpus,
  aim: LetterAim,
  date = new Date(),
): LetterHead {
  const recipient = aim.intermediary ?? aim.recipient;
  // « Lyon, France » → « Lyon ».
  const city = corpus.profile.location.split(",")[0]?.trim();
  const day = longDay.format(date);
  return {
    name: corpus.profile.name,
    title: corpus.profile.title.fr,
    contacts: [
      corpus.contact.email,
      ...(corpus.contact.phone ? [corpus.contact.phone] : []),
      ...corpus.contact.links.map((link) => link.url),
    ],
    ...(recipient ? { recipient } : {}),
    placeAndDate: city ? `${city}, le ${day}` : `Le ${day}`,
    object: letterObject(aim),
  };
}

/** « Prenom_Nom_Lettre_Entreprise.pdf », cleaned like the name of a CV's file. */
export const letterFileName = (fullName: string, company?: string) =>
  fileNameOf(fullName, "pdf", company, "Lettre");
