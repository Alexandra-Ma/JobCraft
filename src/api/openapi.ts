import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from "@asteasolutions/zod-to-openapi";
import type { z } from "zod";
import type { PublicCorpus } from "@/corpus/schema";
import { formats } from "./negotiation";
import { problemMediaType, problemSchema } from "./problem";
import { contentQuery } from "./query";
import { contactQuery, contactSchema } from "./resources/contact";
import { educationListSchema } from "./resources/education";
import {
  experienceDetailSchema,
  experienceIdParams,
  experienceListSchema,
  experiencesQuery,
} from "./resources/experiences";
import { profileSchema } from "./resources/profile";
import {
  projectDetailSchema,
  projectIdParams,
  projectListSchema,
  projectsQuery,
} from "./resources/projects";
import { resumeSchema } from "./resources/resume";
import {
  skillCategoriesQuery,
  skillCategoryListSchema,
} from "./resources/skill-categories";
import {
  skillDetailSchema,
  skillIdParams,
  skillListSchema,
  skillsQuery,
} from "./resources/skills";

export const apiBasePath = "/api/v1";

const problem = (description: string) => ({
  description,
  content: { [problemMediaType]: { schema: problemSchema } },
});

type Resource = {
  path: string;
  operationId: string;
  summary: string;
  description: string;
  schema: z.ZodType;
  query: z.ZodObject;
  params?: z.ZodObject;
};

/** Une Route de contenu : servie en JSON ou en YAML, avec ses erreurs possibles. */
function registerResource(registry: OpenAPIRegistry, resource: Resource) {
  registry.registerPath({
    method: "get",
    path: resource.path,
    operationId: resource.operationId,
    summary: resource.summary,
    tags: ["CV"],
    request: { query: resource.query, params: resource.params },
    responses: {
      200: {
        description: resource.description,
        content: {
          [formats.json]: { schema: resource.schema },
          [formats.yaml]: { schema: resource.schema },
        },
      },
      ...(Object.keys(resource.query.shape).length > 0
        ? { 400: problem("Un paramètre de requête est invalide.") }
        : {}),
      ...(resource.params
        ? { 404: problem("Aucun élément ne porte cet identifiant.") }
        : {}),
      406: problem(
        "Aucun des formats demandés dans `Accept` n'est servi (seuls JSON et YAML le sont).",
      ),
    },
  });
}

/**
 * La spec OpenAPI, construite à partir du Corpus courant : les filtres par Compétence
 * listent les Compétences qui existent au moment de l'appel.
 */
export function buildOpenApiDocument(corpus: PublicCorpus) {
  const registry = new OpenAPIRegistry();

  registerResource(registry, {
    path: "/profile",
    operationId: "getProfile",
    summary: "Identité et accroche",
    description: "Le profil d'Alexandra.",
    schema: profileSchema,
    query: contentQuery,
  });

  registerResource(registry, {
    path: "/experiences",
    operationId: "listExperiences",
    summary: "Parcours professionnel",
    description: "Les Expériences, de la plus récente à la plus ancienne.",
    schema: experienceListSchema(corpus),
    query: experiencesQuery(corpus),
  });

  registerResource(registry, {
    path: "/experiences/{id}",
    operationId: "getExperience",
    summary: "Une Expérience",
    description: "L'Expérience demandée, avec ses voisines dans le parcours.",
    schema: experienceDetailSchema,
    query: contentQuery,
    params: experienceIdParams,
  });

  registerResource(registry, {
    path: "/skills",
    operationId: "listSkills",
    summary: "Compétences par catégorie",
    description: "Les Compétences, rangées par catégorie.",
    schema: skillListSchema(corpus),
    query: skillsQuery(corpus),
  });

  registerResource(registry, {
    path: "/skill-categories",
    operationId: "listSkillCategories",
    summary: "Catégories de Compétences",
    description:
      "Les Catégories de Compétences, dans l'ordre du site ; seulement celles qui ont au moins une Compétence.",
    schema: skillCategoryListSchema,
    query: skillCategoriesQuery,
  });

  registerResource(registry, {
    path: "/skills/{id}",
    operationId: "getSkill",
    summary: "Une Compétence",
    description:
      "La Compétence demandée et les Expériences où elle a été mise en œuvre.",
    schema: skillDetailSchema,
    query: contentQuery,
    params: skillIdParams,
  });

  registerResource(registry, {
    path: "/education",
    operationId: "listEducation",
    summary: "Formation",
    description: "Les diplômes, du plus récent au plus ancien.",
    schema: educationListSchema,
    query: contentQuery,
  });

  registerResource(registry, {
    path: "/projects",
    operationId: "listProjects",
    summary: "Projets et études de cas",
    description: "Les Projets, dans l'ordre choisi par Alexandra.",
    schema: projectListSchema(corpus),
    query: projectsQuery(corpus),
  });

  registerResource(registry, {
    path: "/projects/{id}",
    operationId: "getProject",
    summary: "Un Projet",
    description: "L'étude de cas du Projet demandé.",
    schema: projectDetailSchema,
    query: contentQuery,
    params: projectIdParams,
  });

  registerResource(registry, {
    path: "/contact",
    operationId: "getContact",
    summary: "Me contacter",
    description: "Adresse e-mail et liens.",
    schema: contactSchema,
    query: contactQuery,
  });

  registerResource(registry, {
    path: "/resume",
    operationId: "getResume",
    summary: "CV complet",
    description:
      "Profil, Expériences, Compétences, Formation, Projets et Contact, en une seule réponse.",
    schema: resumeSchema,
    query: contentQuery,
  });

  registry.registerPath({
    method: "get",
    path: "/resume.json",
    operationId: "getJsonResume",
    summary: "CV au format JSON Resume",
    description:
      "Le CV au standard [JSON Resume](https://jsonresume.org/schema), toujours en JSON, quel que soit l'en-tête `Accept`.",
    tags: ["Exports"],
    request: { query: contentQuery },
    responses: {
      200: {
        description: "Le CV au format JSON Resume.",
        content: {
          [formats.json]: {
            schema: {
              type: "object",
              externalDocs: { url: "https://jsonresume.org/schema" },
            },
          },
        },
      },
      400: problem("Un paramètre de requête est invalide."),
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

  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Alexandra Masvidal — CV API",
      version: "1.0.0",
      description: [
        "Le parcours d'Alexandra Masvidal, développeuse frontend, exposé sous forme d'API.",
        "",
        "Les ressources sont servies en JSON (par défaut) ou en YAML selon l'en-tête `Accept`.",
        "Les collections sont enveloppées : `meta` (filtres appliqués, nombre d'éléments) puis `data`.",
        "Les erreurs suivent la RFC 9457 (`application/problem+json`) ; un chemin inconnu sous `/api/v1` renvoie une 404.",
      ].join("\n"),
    },
    servers: [{ url: apiBasePath }],
  });
}
