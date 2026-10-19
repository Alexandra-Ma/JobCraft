import { z } from "zod";

import { siteOrigin } from "@/site";
export const problemMediaType = "application/problem+json";

export const problemSchema = z
  .object({
    type: z.string().describe("URI qui identifie le type d'erreur."),
    title: z.string().describe("Résumé lisible du type d'erreur."),
    status: z.number().int().describe("Code de statut HTTP."),
    detail: z.string().describe("Explication propre à cette occurrence."),
    instance: z.string().describe("Chemin de la requête concernée."),
  })
  .catchall(z.unknown())
  .meta({
    id: "Problem",
    description: "Erreur au format RFC 9457 (application/problem+json).",
  });

export type Problem = z.infer<typeof problemSchema>;

type ProblemInit = {
  slug: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  extensions?: Record<string, unknown>;
};

export function problemResponse(init: ProblemInit): Response {
  const problem: Problem = {
    type: `${siteOrigin}/problems/${init.slug}`,
    title: init.title,
    status: init.status,
    detail: init.detail,
    instance: init.instance,
    ...init.extensions,
  };
  return new Response(JSON.stringify(problem), {
    status: init.status,
    headers: { "Content-Type": problemMediaType, Vary: "Accept" },
  });
}

export function notFound(
  instance: string,
  detail: string,
  extensions?: Record<string, unknown>,
): Response {
  return problemResponse({
    slug: "not-found",
    title: "Ressource introuvable",
    status: 404,
    detail,
    instance,
    extensions,
  });
}

export type InvalidParameter = {
  parameter: string;
  received: string | null;
  allowed?: string[];
  reason: string;
};

export function invalidParameters(
  instance: string,
  errors: InvalidParameter[],
): Response {
  const [first] = errors;
  const detail = first?.allowed
    ? `Le paramètre « ${first.parameter} » doit valoir ${first.allowed.join(", ")} (reçu : « ${first.received} »).`
    : `Le paramètre « ${first?.parameter} » est invalide : ${first?.reason}.`;
  return problemResponse({
    slug: "invalid-parameter",
    title: "Paramètre invalide",
    status: 400,
    detail,
    instance,
    extensions: { errors },
  });
}

export function notAcceptable(instance: string, accept: string): Response {
  return problemResponse({
    slug: "not-acceptable",
    title: "Format non disponible",
    status: 406,
    detail: `Aucun des formats demandés (${accept}) n'est servi. Formats disponibles : application/json, application/yaml.`,
    instance,
  });
}
