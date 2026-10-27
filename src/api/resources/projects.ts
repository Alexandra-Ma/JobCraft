import { z } from "zod";
import {
  type ProjectStatus,
  type PublicCorpus,
  projectStatuses,
} from "@/corpus/schema";
import type { Outcome } from "../http";
import { type Lang, localize } from "../lang";
import { neighbourSchema, neighbours } from "../neighbours";
import { notFound } from "../problem";
import { collectionSchema, langParam } from "../query";
import { skillIdParam } from "./skills";

export const projectSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    tagline: z.string(),
    status: z.enum(projectStatuses).meta({
      description:
        "`live` : en ligne ; `delivered` : livré, non déployé ; `in-progress` : en cours.",
    }),
    period: z
      .object({ start: z.string(), end: z.string().nullable() })
      .nullable(),
    role: z.string(),
    team: z.string().optional(),
    setting: z
      .union([
        z.object({
          type: z.literal("experience"),
          experience: z.object({
            id: z.string(),
            title: z.string(),
            employer: z.string(),
          }),
        }),
        z.object({ type: z.literal("other"), label: z.string() }),
      ])
      .meta({
        description:
          "Le cadre du Projet : une Expérience, ou un cadre libre (bénévolat…).",
      }),
    context: z.string(),
    contribution: z.string(),
    skills: z.array(z.object({ id: z.string(), label: z.string() })),
    challenges: z.array(z.object({ title: z.string(), body: z.string() })),
    result: z.string(),
    screenshots: z.array(z.object({ url: z.string(), alt: z.string() })),
    links: z.array(
      z.object({
        kind: z.enum(["site", "code", "page"]),
        label: z.string(),
        url: z.string(),
      }),
    ),
    featured: z
      .boolean()
      .optional()
      .meta({ description: "Projet mis en avant (« Projet phare »)." }),
    draft: z
      .boolean()
      .optional()
      .meta({ description: "Contenu provisoire, en cours de rédaction." }),
  })
  .meta({
    id: "Project",
    description: "Un Projet, sous forme d'étude de cas.",
  });

export type Project = z.infer<typeof projectSchema>;

export const projectDetailSchema = projectSchema
  .extend({
    previous: neighbourSchema,
    next: neighbourSchema,
  })
  .meta({
    id: "ProjectDetail",
    description:
      "Un Projet, avec ses voisins dans la liste des Projets (la navigation boucle).",
  });

export type ProjectDetail = z.infer<typeof projectDetailSchema>;

export const statusParam = z
  .enum(projectStatuses)
  .optional()
  .meta({ description: "Ne garder que les Projets dans ce statut." });

const projectFilters = (corpus: PublicCorpus) => ({
  lang: langParam,
  status: statusParam,
  skill: skillIdParam(corpus).optional().meta({
    description: "Ne garder que les Projets qui mobilisent cette Compétence.",
  }),
});

export const projectsQuery = (corpus: PublicCorpus) =>
  z.object(projectFilters(corpus));

export const projectIdParams = z.object({
  id: z.string().meta({
    description: "Identifiant du Projet.",
    example: "ce-site",
  }),
});

export const projectListSchema = (corpus: PublicCorpus) =>
  collectionSchema("ProjectList", projectSchema, projectFilters(corpus));

export type ProjectList = z.infer<ReturnType<typeof projectListSchema>>;

type Entry = PublicCorpus["projects"][number];

function toProject(corpus: PublicCorpus, entry: Entry, lang: Lang): Project {
  const { setting } = entry;
  const experience =
    "experience" in setting
      ? corpus.experiences.find((e) => e.id === setting.experience)
      : undefined;
  return {
    id: entry.id,
    title: localize(entry.title, lang),
    tagline: localize(entry.tagline, lang),
    status: entry.status,
    period: entry.period
      ? { start: entry.period.start, end: entry.period.end ?? null }
      : null,
    role: localize(entry.role, lang),
    ...(entry.team ? { team: localize(entry.team, lang) } : {}),
    setting: experience
      ? {
          type: "experience",
          experience: {
            id: experience.id,
            title: localize(experience.title, lang),
            employer: experience.employer.name,
          },
        }
      : {
          type: "other",
          label: "label" in setting ? localize(setting.label, lang) : "",
        },
    context: localize(entry.context, lang),
    contribution: localize(entry.contribution, lang),
    skills: entry.skills.flatMap((id) => {
      const skill = corpus.skills.find((candidate) => candidate.id === id);
      return skill ? [{ id, label: localize(skill.label, lang) }] : [];
    }),
    challenges: entry.challenges.map((challenge) => ({
      title: localize(challenge.title, lang),
      body: localize(challenge.body, lang),
    })),
    result: localize(entry.result, lang),
    screenshots: entry.screenshots.map((screenshot) => ({
      url: screenshot.src,
      alt: localize(screenshot.alt, lang),
    })),
    links: entry.links,
    ...(entry.featured ? { featured: true } : {}),
    ...(entry.draft ? { draft: true } : {}),
  };
}

/** Les Projets, dans l'ordre choisi par Alexandra. */
export function listProjects(
  corpus: PublicCorpus,
  query: { lang: Lang; status?: ProjectStatus; skill?: string },
): ProjectList {
  const data = corpus.projects
    .filter((entry) => !query.status || entry.status === query.status)
    .filter((entry) => !query.skill || entry.skills.includes(query.skill))
    .map((entry) => toProject(corpus, entry, query.lang));
  return { meta: { ...query, count: data.length }, data };
}

export function getProject(
  corpus: PublicCorpus,
  id: string,
  query: { lang: Lang },
): Outcome {
  const index = corpus.projects.findIndex((project) => project.id === id);
  const entry = corpus.projects[index];
  if (!entry) {
    return notFound(
      `/api/v1/projects/${id}`,
      `Aucun Projet ne porte l'identifiant ${id}.`,
      { available: corpus.projects.map((project) => project.id) },
    );
  }
  const body: ProjectDetail = {
    ...toProject(corpus, entry, query.lang),
    ...neighbours(corpus.projects, index, (neighbour) => ({
      id: neighbour.id,
      title: localize(neighbour.title, query.lang),
    })),
  };
  return { body };
}
