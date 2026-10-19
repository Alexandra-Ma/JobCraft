import { stringify } from "yaml";
import type { z } from "zod";
import { formats, negotiate } from "./negotiation";
import {
  type InvalidParameter,
  invalidParameters,
  notAcceptable,
} from "./problem";

const cacheControl = "public, max-age=0, must-revalidate";

/** Ce que produit une Route : un corps à sérialiser, ou une réponse d'erreur déjà prête. */
export type Outcome = { body: unknown } | Response;

function validationErrors(
  error: z.ZodError,
  search: URLSearchParams,
): InvalidParameter[] {
  return error.issues.map((issue) => {
    const parameter = String(issue.path[0] ?? "");
    return {
      parameter,
      received: search.get(parameter),
      ...(issue.code === "invalid_value"
        ? { allowed: issue.values.map(String) }
        : {}),
      reason: issue.message,
    };
  });
}

/**
 * Traite une requête GET de l'API, dans l'ordre :
 * format demandé (406), paramètres de requête (400), puis la ressource elle-même.
 * La réponse est servie en JSON ou en YAML selon l'en-tête `Accept`.
 */
export function handle<Query>(
  request: Request,
  querySchema: z.ZodType<Query>,
  produce: (query: Query) => Outcome,
): Response {
  const url = new URL(request.url);
  const accept = request.headers.get("Accept");
  const format = negotiate(accept);
  if (!format) return notAcceptable(url.pathname, accept ?? "");

  const query = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!query.success) {
    return invalidParameters(
      url.pathname,
      validationErrors(query.error, url.searchParams),
    );
  }

  const outcome = produce(query.data);
  if (outcome instanceof Response) return outcome;

  const payload =
    format === "yaml"
      ? stringify(outcome.body, { lineWidth: 0 })
      : JSON.stringify(outcome.body);
  return new Response(payload, {
    headers: {
      "Content-Type": `${formats[format]}; charset=utf-8`,
      "Cache-Control": cacheControl,
      Vary: "Accept",
    },
  });
}

/**
 * Comme `handle`, mais toujours en JSON, quel que soit l'en-tête `Accept` :
 * pour les Routes dont le chemin fixe le format (`*.json`).
 */
export function handleJson<Query>(
  request: Request,
  querySchema: z.ZodType<Query>,
  produce: (query: Query) => unknown,
): Response {
  const url = new URL(request.url);
  const query = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!query.success) {
    return invalidParameters(
      url.pathname,
      validationErrors(query.error, url.searchParams),
    );
  }
  return jsonResponse(produce(query.data));
}

/** Réponse toujours en JSON, pour les Routes dont le chemin fixe le format (`*.json`). */
export function jsonResponse(body: unknown): Response {
  return Response.json(body, { headers: { "Cache-Control": cacheControl } });
}
