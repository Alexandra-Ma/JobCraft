import { stringify } from "yaml";
import { formats, negotiate } from "./negotiation";
import { notAcceptable } from "./problem";

const cacheControl = "public, max-age=0, must-revalidate";

/**
 * Réponse d'une Route : JSON ou YAML selon l'en-tête `Accept`,
 * 406 en `application/problem+json` si aucun format demandé n'est servi.
 */
export function respond(request: Request, body: unknown): Response {
  const accept = request.headers.get("Accept");
  const format = negotiate(accept);
  if (!format) {
    return notAcceptable(new URL(request.url).pathname, accept ?? "");
  }
  const payload =
    format === "yaml"
      ? stringify(body, { lineWidth: 0 })
      : JSON.stringify(body);
  return new Response(payload, {
    headers: {
      "Content-Type": `${formats[format]}; charset=utf-8`,
      "Cache-Control": cacheControl,
      Vary: "Accept",
    },
  });
}

/** Réponse toujours en JSON, pour les Routes dont le chemin fixe le format (`*.json`). */
export function jsonResponse(body: unknown): Response {
  return Response.json(body, { headers: { "Cache-Control": cacheControl } });
}
