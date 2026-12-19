import { z } from "zod";
import type { Bullet, GeneratedCv } from "./cv";
import { type CvCatalog, reviewPool } from "./cv-catalog";

/**
 * A bullet as the review form sends it: its text, and the Faits it keeps when it is
 * rewritten; without Faits, it was added by hand.
 */
const bulletEditSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "La puce est vide : écrivez-la, ou retirez-la."),
  facts: z.array(z.string()).optional(),
});

/**
 * What Alexandra can change in a draft CV (ticket 06): its private name, the job title
 * aimed at, the wording, what is kept in which order, and what is added from the
 * Corpus. Employers, places, dates, schools and contact details stay those of the Corpus.
 */
export const cvEditSchema = z.object({
  name: z.string().trim().min(1, "Le nom du CV est obligatoire."),
  title: z.string().trim().min(1, "L'intitulé visé est obligatoire."),
  /** The checkbox « Ajouter la photo du Profil »: sent only when ticked. */
  photo: z.literal("on").optional(),
  summary: bulletEditSchema,
  sections: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("experience"),
          items: z
            .array(
              z.object({
                id: z.string(),
                title: z
                  .string()
                  .trim()
                  .min(1, "L'intitulé du poste est obligatoire."),
                bullets: z.array(bulletEditSchema).default([]),
              }),
            )
            .default([]),
        }),
        z.object({
          kind: z.literal("skills"),
          skills: z.array(z.string()).default([]),
        }),
        z.object({
          kind: z.literal("education"),
          items: z.array(z.object({ id: z.string() })).default([]),
        }),
        z.object({
          kind: z.literal("languages"),
          languages: z.array(z.string()).default([]),
        }),
      ]),
    )
    .default([]),
});

export type CvEdit = z.infer<typeof cvEditSchema>;
type BulletEdit = z.infer<typeof bulletEditSchema>;

const bulletOf = ({ text, facts }: BulletEdit): Bullet =>
  facts && facts.length > 0 ? { text, facts } : { text, manual: true };

const editOf = (bullet: Bullet): BulletEdit =>
  "facts" in bullet
    ? { text: bullet.text, facts: bullet.facts }
    : { text: bullet.text };

/** The form's starting values: the CV as it is saved, in the shape of an edit. */
export function toEdit(name: string, cv: GeneratedCv): CvEdit {
  return {
    name,
    title: cv.header.title,
    ...(cv.photo ? { photo: "on" } : {}),
    summary: editOf(cv.summary),
    sections: cv.sections.map((section) => {
      switch (section.kind) {
        case "experience":
          return {
            kind: "experience",
            items: section.items.map((item) => ({
              id: item.experienceId,
              title: item.title,
              bullets: item.bullets.map(editOf),
            })),
          };
        case "skills":
          return {
            kind: "skills",
            skills: section.skills.map((skill) => skill.skillId),
          };
        case "education":
          return {
            kind: "education",
            items: section.items.map((item) => ({ id: item.educationId })),
          };
        // "languages", the last kind.
        default:
          return {
            kind: "languages",
            languages: section.languages.map((language) => language.skillId),
          };
      }
    }),
  };
}

/** Each identifier once, at its first place: an element is not in a CV twice. */
function once<Item>(items: Item[], idOf: (item: Item) => string): Item[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = idOf(item);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * The CV once edited: the wording and the order of the edit, the facts that do not
 * change (employer, dates, school, level…) from the saved CV, or from the catalogue of
 * the Corpus for an element added in the review. An element that is in neither is
 * ignored; a section left empty disappears.
 */
export function applyEdit(
  saved: GeneratedCv,
  edit: CvEdit,
  catalog: CvCatalog,
): GeneratedCv {
  const pool = reviewPool(saved, catalog);

  const sections = edit.sections.flatMap((section): GeneratedCv["sections"] => {
    switch (section.kind) {
      case "experience": {
        const items = once(section.items, (item) => item.id).flatMap((item) => {
          const base = pool.experiences.find((k) => k.experienceId === item.id);
          return base
            ? [
                {
                  ...base,
                  title: item.title,
                  bullets: item.bullets.map(bulletOf),
                },
              ]
            : [];
        });
        return items.length > 0 ? [{ kind: "experience", items }] : [];
      }
      case "skills": {
        const skills = once(section.skills, (id) => id).flatMap((id) => {
          const skill = pool.skills.find((k) => k.skillId === id);
          return skill ? [{ skillId: skill.skillId, label: skill.label }] : [];
        });
        return skills.length > 0 ? [{ kind: "skills", skills }] : [];
      }
      case "education": {
        const items = once(section.items, (item) => item.id).flatMap((item) =>
          pool.education.filter((k) => k.educationId === item.id),
        );
        return items.length > 0 ? [{ kind: "education", items }] : [];
      }
      // "languages", the last kind.
      default: {
        const languages = once(section.languages, (id) => id).flatMap((id) =>
          pool.languages.filter((language) => language.skillId === id),
        );
        return languages.length > 0 ? [{ kind: "languages", languages }] : [];
      }
    }
  });

  return {
    header: { ...saved.header, title: edit.title },
    summary: bulletOf(edit.summary),
    sections,
    photo: edit.photo === "on",
  };
}

/**
 * The bullets that cite a Fait the Corpus does not have (a form tampered with, or a
 * Fait deleted meanwhile), by the path of their text field.
 */
export function unknownFacts(
  edit: CvEdit,
  known: ReadonlySet<string> | ReadonlyMap<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const check = (bullet: BulletEdit, path: string) => {
    const unknown = (bullet.facts ?? []).filter((fact) => !known.has(fact));
    if (unknown.length > 0) {
      errors[`${path}.text`] =
        `Cette puce cite un Fait absent du Corpus : ${unknown.join(", ")}.`;
    }
  };
  check(edit.summary, "summary");
  edit.sections.forEach((section, s) => {
    if (section.kind !== "experience") return;
    section.items.forEach((item, i) => {
      item.bullets.forEach((bullet, b) => {
        check(bullet, `sections.${s}.items.${i}.bullets.${b}`);
      });
    });
  });
  return errors;
}

const looseBullet = z.object({
  text: z.string().optional(),
  facts: z.array(z.string()).optional(),
});

/**
 * The sections of a form sent back after a refused save, read without the rules: an
 * empty title must not empty the form.
 */
export const looseSectionsSchema = z
  .array(
    z.discriminatedUnion("kind", [
      z.object({
        kind: z.literal("experience"),
        items: z
          .array(
            z.object({
              id: z.string(),
              title: z.string().default(""),
              bullets: z.array(looseBullet).default([]),
            }),
          )
          .default([]),
      }),
      z.object({
        kind: z.literal("skills"),
        skills: z.array(z.string()).default([]),
      }),
      z.object({
        kind: z.literal("education"),
        items: z.array(z.object({ id: z.string() })).default([]),
      }),
      z.object({
        kind: z.literal("languages"),
        languages: z.array(z.string()).default([]),
      }),
    ]),
  )
  .catch([]);
