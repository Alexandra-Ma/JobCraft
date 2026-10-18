import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from "@asteasolutions/zod-to-openapi";
import type { z } from "zod";
import { formats } from "./negotiation";
import { problemMediaType, problemSchema } from "./problem";
import { profileSchema } from "./resources/profile";

export const apiBasePath = "/api/v1";

const registry = new OpenAPIRegistry();

/** Une même ressource, servie en JSON ou en YAML selon l'en-tête `Accept`. */
function negotiated(schema: z.ZodType) {
  return {
    [formats.json]: { schema },
    [formats.yaml]: { schema },
  };
}

const notAcceptable = {
  description:
    "Aucun des formats demandés dans `Accept` n'est servi (seuls JSON et YAML le sont).",
  content: { [problemMediaType]: { schema: problemSchema } },
};

registry.registerPath({
  method: "get",
  path: "/profile",
  operationId: "getProfile",
  summary: "Identité et accroche",
  tags: ["CV"],
  responses: {
    200: {
      description: "Le profil d'Alexandra.",
      content: negotiated(profileSchema),
    },
    406: notAcceptable,
  },
});

registry.registerPath({
  method: "get",
  path: "/openapi.json",
  operationId: "getOpenApi",
  summary: "Spécification OpenAPI 3.1",
  description: "Toujours en JSON, quel que soit l'en-tête `Accept`.",
  tags: ["Méta"],
  responses: {
    200: {
      description: "Ce document.",
      content: { [formats.json]: { schema: { type: "object" } } },
    },
  },
});

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Alexandra Masvidal — CV API",
      version: "1.0.0",
      description: [
        "Le parcours d'Alexandra Masvidal, développeuse frontend, exposé sous forme d'API.",
        "",
        "Les ressources sont servies en JSON (par défaut) ou en YAML selon l'en-tête `Accept`.",
        "Les erreurs suivent la RFC 9457 (`application/problem+json`) ; un chemin inconnu sous `/api/v1` renvoie une 404.",
      ].join("\n"),
    },
    servers: [{ url: apiBasePath }],
  });
}
