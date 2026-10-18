/** Réponse JSON commune à toutes les Routes. */
export function jsonResponse(body: unknown): Response {
  return Response.json(body, {
    headers: { "Cache-Control": "public, max-age=0, must-revalidate" },
  });
}
