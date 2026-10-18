import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from "@asteasolutions/zod-to-openapi";
import { profileSchema } from "./resources/profile";

export const apiBasePath = "/api/v1";

const registry = new OpenAPIRegistry();

registry.registerPath({
  method: "get",
  path: "/profile",
  operationId: "getProfile",
  summary: "Identité et accroche",
  tags: ["CV"],
  responses: {
    200: {
      description: "Le profil d'Alexandra.",
      content: { "application/json": { schema: profileSchema } },
    },
  },
});

registry.registerPath({
  method: "get",
  path: "/openapi.json",
  operationId: "getOpenApi",
  summary: "Spécification OpenAPI 3.1",
  tags: ["Méta"],
  responses: {
    200: {
      description: "Ce document.",
      content: { "application/json": { schema: { type: "object" } } },
    },
  },
});

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Alexandra Masvidal — CV API",
      version: "1.0.0",
      description:
        "Le parcours d'Alexandra Masvidal, développeuse frontend, exposé sous forme d'API.",
    },
    servers: [{ url: apiBasePath }],
  });
}
