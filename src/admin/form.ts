import type { z } from "zod";

/** Les erreurs d'un formulaire, par chemin de champ (`title.fr`, `links.0.url`) ; `""` pour le formulaire entier. */
export type FieldErrors = Record<string, string>;

/**
 * L'état d'un formulaire du Backoffice après un envoi. `submission` change à chaque envoi :
 * le formulaire est alors remonté avec `values`, ce qui garde la saisie en cas d'erreur.
 */
export type FormState = {
  submission: number;
  values?: unknown;
  errors?: FieldErrors;
  saved?: boolean;
};

export const initialFormState: FormState = { submission: 0 };

/**
 * A text as it is saved: a browser sends the line breaks of a text area as `\r\n`,
 * and shows them as `\n`. Saved as sent, the text would differ from what its field
 * holds, and count as an unsaved change.
 */
export const savedLineBreaks = (text: string) => text.replace(/\r\n?/g, "\n");

/**
 * Reconstruit un objet à partir des champs d'un formulaire nommés par chemin
 * (`title.fr`, `links.0.url`). Un champ vide devient absent : c'est au schéma de dire
 * s'il est obligatoire. Les champs techniques de Next (`$ACTION…`) sont ignorés.
 */
export function formToObject(formData: FormData): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  for (const [name, raw] of formData) {
    if (name.startsWith("$") || typeof raw !== "string") continue;
    const value = savedLineBreaks(raw.trim());
    if (value === "") continue;
    const path = name.split(".");
    let node: Record<string, unknown> | unknown[] = root;
    path.forEach((segment, index) => {
      const last = index === path.length - 1;
      const key = /^\d+$/.test(segment) ? Number(segment) : segment;
      const container = node as Record<string | number, unknown>;
      if (last) {
        container[key] = value;
        return;
      }
      container[key] ??= /^\d+$/.test(path[index + 1] ?? "") ? [] : {};
      node = container[key] as Record<string, unknown> | unknown[];
    });
  }
  return compactArrays(root) as Record<string, unknown>;
}

/** Retire les trous d'un tableau (ligne entièrement vide). */
function compactArrays(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map(compactArrays);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, compactArrays(item)]),
    );
  }
  return value;
}

/** La valeur texte à un chemin (`title.fr`), pour pré-remplir un champ. */
export function valueAt(values: unknown, path: string): string {
  let node = values;
  for (const segment of path.split(".")) {
    if (!node || typeof node !== "object") return "";
    node = (node as Record<string, unknown>)[segment];
  }
  return node === undefined || node === null ? "" : String(node);
}

/**
 * Les erreurs Zod du Corpus complet, en français, par chemin de champ du formulaire :
 * `prefix` est le chemin de l'élément édité (`["profile"]`, `["experiences", 3]`).
 * Une erreur ailleurs dans le Corpus (une référence cassée…) vaut pour le formulaire entier.
 */
export function fieldErrors(
  error: z.ZodError,
  prefix: (string | number)[],
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const path = issue.path.map(String);
    const inside = prefix.every(
      (segment, index) => path[index] === String(segment),
    );
    if (inside) {
      errors[path.slice(prefix.length).join(".")] ??= frenchMessage(issue);
    } else {
      errors[""] ??=
        issue.code === "custom"
          ? issue.message
          : `${path.join(".")} : ${frenchMessage(issue)}`;
    }
  }
  return errors;
}

/**
 * The errors of a form that edits several parts of the Corpus at once (the Profile and
 * the Contact): field paths keep the part's name (`profile.name`); an error elsewhere in
 * the Corpus is for the whole form.
 */
export function partErrors(
  error: z.ZodError,
  parts: readonly string[],
): FieldErrors {
  const errors: FieldErrors = {};
  for (const [path, message] of Object.entries(fieldErrors(error, []))) {
    if (parts.includes(path.split(".")[0] ?? "")) errors[path] ??= message;
    else errors[""] ??= message;
  }
  return errors;
}

/** Un identifiant en kebab-case proposé à partir d'un titre (« Développeuse React » → `developpeuse-react`). */
export function slugify(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function frenchMessage(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case "invalid_type":
      return issue.input === undefined
        ? "Champ obligatoire."
        : "Valeur invalide.";
    case "too_small":
      return issue.origin === "string"
        ? "Champ obligatoire."
        : "Pas assez d'éléments.";
    case "invalid_format":
      if (issue.format === "email") return "Adresse e-mail invalide.";
      if (issue.format === "url") return "Adresse https:// invalide.";
      return issue.format === "regex" ? issue.message : "Format invalide.";
    case "invalid_value":
      return `Valeur attendue : ${issue.values.join(", ")}.`;
    default:
      return issue.message;
  }
}
