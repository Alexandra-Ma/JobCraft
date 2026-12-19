import { type GeneratedCv, sectionTitles } from "./cv";

/**
 * The one ATS template (ticket 07), as plain blocks of text: what the PDF, the DOCX
 * and the preview all lay out the same way. One column, standard headings, one
 * contact per line, homogeneous dates (`docs/regles-ats.md`, « Mise en forme »,
 * « Dates et coordonnées »).
 */
export type CvLayout = {
  name: string;
  title: string;
  /** One per line, without separators; links written in full. */
  contacts: string[];
  /** Whether the Profile's photo goes in the body, above the name. */
  photo: boolean;
  sections: LayoutSection[];
};

export type LayoutEntry = {
  /** In bold: the job, or the diploma. */
  title: string;
  /** In blue, at the start of the details line: the employer, or the school. */
  organization: string;
  /** In italics, after the organization on the same line: where, and when. */
  details: string;
  /** `manual`: added by hand, said in the review only, never in the files. */
  bullets: { text: string; manual: boolean }[];
};

export type LayoutSection = {
  heading: string;
  /** A paragraph (the summary, the list of Skills or languages)… */
  text?: string;
  /** …or entries (Experiences, education). */
  entries?: LayoutEntry[];
};

/**
 * The template's colours, after the Portfolio's printed CV: a pale blue banner with
 * dark text (no white text, which an ATS could take for hidden text), blue headings,
 * employers and bullets.
 */
export const cvColors = {
  banner: "#eef2ff",
  name: "#1a35a3",
  accent: "#2547d0",
  text: "#1e2d47",
  muted: "#4a5872",
  line: "#d9dfea",
};

/** The details line of an entry, as it reads: « Employeur, Ville · Période ». */
export const detailsLine = (entry: LayoutEntry) =>
  `${entry.organization}, ${entry.details}`;

const months = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];

/** « 2025-03 » → « Mars 2025 », the month in full (`docs/regles-ats.md`). */
export function monthYear(value: string): string {
  const [year, month] = value.split("-");
  return `${months[Number(month) - 1] ?? ""} ${year}`.trim();
}

/** « Mars 2025 – aujourd'hui »: one format, one dash, on one line. */
export function period(start: string, end?: string): string {
  return `${monthYear(start)} – ${end ? monthYear(end) : "aujourd'hui"}`;
}

/** The CV laid out by the template: a pure function of the CV généré. */
export function cvLayout(cv: GeneratedCv): CvLayout {
  const sections: LayoutSection[] = [
    { heading: "Profil", text: cv.summary.text },
  ];
  for (const section of cv.sections) {
    const heading = sectionTitles[section.kind];
    switch (section.kind) {
      case "experience":
        sections.push({
          heading,
          entries: section.items.map((item) => ({
            title: item.title,
            organization: item.employer,
            details: `${item.location} · ${period(item.start, item.end)}`,
            bullets: item.bullets.map((bullet) => ({
              text: bullet.text,
              manual: !("facts" in bullet),
            })),
          })),
        });
        break;
      case "skills":
        sections.push({
          heading,
          text: section.skills.map((skill) => skill.label).join(", "),
        });
        break;
      case "education":
        sections.push({
          heading,
          entries: section.items.map((item) => ({
            title: item.title,
            organization: item.school,
            details: `${item.location} · ${item.year}`,
            bullets: [],
          })),
        });
        break;
      // "languages", the last kind.
      default:
        sections.push({
          heading,
          text: section.languages
            .map((language) =>
              language.level
                ? `${language.label} (${language.level})`
                : language.label,
            )
            .join(", "),
        });
    }
  }
  return {
    name: cv.header.name,
    title: cv.header.title,
    contacts: [
      cv.header.email,
      ...(cv.header.phone ? [cv.header.phone] : []),
      ...cv.header.links.map((link) => link.url),
    ],
    photo: cv.photo,
    sections,
  };
}

/**
 * The file's name: the candidate's first and last names, then the company it goes to
 * when one is known, « Prenom_Nom_CV_Entreprise.pdf » (`docs/regles-ats.md`,
 * « Formats de fichier »).
 */
export function cvFileName(
  cv: GeneratedCv,
  extension: "pdf" | "docx",
  company?: string,
) {
  return fileNameOf(cv.header.name, extension, company);
}

/** Letters and digits only, without accents, joined by « _ ». */
const fileWords = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/**
 * « Prenom_Nom_CV.pdf » for these names; a CV importé takes the Profile's. The company
 * comes last, so that the files of several answers do not share a name. A letter is
 * named the same way, « Prenom_Nom_Lettre_Entreprise.pdf ».
 */
export function fileNameOf(
  fullName: string,
  extension: "pdf" | "docx",
  company?: string,
  document: "CV" | "Lettre" = "CV",
) {
  const suffix = company ? fileWords(company) : "";
  return `${fileWords(fullName)}_${document}${suffix ? `_${suffix}` : ""}.${extension}`;
}
