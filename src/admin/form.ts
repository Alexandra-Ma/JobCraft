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
 * Reconstruit un objet à partir des champs d'un formulaire nommés par chemin
 * (`title.fr`, `links.0.url`). Un champ vide devient absent : c'est au schéma de dire
 * s'il est obligatoire. Les champs techniques de Next (`$ACTION…`) sont ignorés.
 */
export function formToObject(formData: FormData): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  for (const [name, raw] of formData) {
    if (name.startsWith("$") || typeof raw !== "string") continue;
    const value = raw.trim();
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

/** Les erreurs Zod d'une entité (`profile`, `contact`…), en français, par chemin de champ. */
export function fieldErrors(error: z.ZodError, entity: string): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const [root, ...path] = issue.path.map(String);
    const key = root === entity ? path.join(".") : "";
    errors[key] ??= frenchMessage(issue);
  }
  return errors;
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
