import { z } from "zod";
import {
  type ExperienceDomain,
  experienceDomains,
  type PublicCorpus,
} from "@/corpus/schema";
import type { Outcome } from "../http";
import { type Lang, localize } from "../lang";
import { neighbourSchema, neighbours } from "../neighbours";
import { notFound } from "../problem";
import { collectionSchema, langParam } from "../query";
import { skillIdParam } from "./skills";

export const experienceSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    employer: z.object({
      name: z.string(),
      location: z.string(),
      icon: z
        .object({ url: z.string(), alt: z.string() })
        .optional()
        .meta({ description: "Icône de l'employeur, quand elle est fournie." }),
    }),
    period: z.object({
      start: z.string().meta({ description: "Mois de début (AAAA-MM)." }),
      end: z
        .string()
        .nullable()
        .meta({ description: "Mois de fin (AAAA-MM), `null` si en cours." }),
    }),
    domain: z.enum(experienceDomains),
    context: z.string().optional(),
    missions: z.array(z.string()),
    skills: z
      .array(z.object({ id: z.string(), label: z.string() }))
      .meta({ description: "Les Compétences mobilisées." }),
  })
  .meta({ id: "Experience", description: "Un poste occupé." });

export type Experience = z.infer<typeof experienceSchema>;

export const experienceDetailSchema = experienceSchema
  .extend({ previous: neighbourSchema, next: neighbourSchema })
  .meta({
    id: "ExperienceDetail",
    description:
      "Une Expérience, avec ses voisines dans le parcours (la navigation boucle).",
  });

export type ExperienceDetail = z.infer<typeof experienceDetailSchema>;

export const domainParam = z
  .enum(experienceDomains)
  .optional()
  .meta({ description: "Ne garder que les Expériences de ce domaine." });

const experienceFilters = (corpus: PublicCorpus) => ({
  lang: langParam,
  domain: domainParam,
  skill: skillIdParam(corpus).optional().meta({
    description:
      "Ne garder que les Expériences qui mobilisent cette Compétence.",
  }),
});

export const experiencesQuery = (corpus: PublicCorpus) =>
  z.object(experienceFilters(corpus));

export const experienceIdParams = z.object({
  id: z.string().meta({
    description: "Identifiant de l'Expérience.",
    example: "elloha",
  }),
});

export const experienceListSchema = (corpus: PublicCorpus) =>
  collectionSchema(
    "ExperienceList",
    experienceSchema,
    experienceFilters(corpus),
  );

export type ExperienceList = z.infer<ReturnType<typeof experienceListSchema>>;

type Entry = PublicCorpus["experiences"][number];

function toExperience(
  corpus: PublicCorpus,
  entry: Entry,
  lang: Lang,
): Experience {
  return {
    id: entry.id,
    title: localize(entry.title, lang),
    employer: {
      name: entry.employer.name,
      location: entry.employer.location,
      ...(entry.employer.icon
        ? {
            icon: {
              url: entry.employer.icon.src,
              alt: localize(entry.employer.icon.alt, lang),
            },
          }
        : {}),
    },
    period: { start: entry.period.start, end: entry.period.end ?? null },
    domain: entry.domain,
    ...(entry.context ? { context: localize(entry.context, lang) } : {}),
    missions: entry.missions.map((mission) => localize(mission, lang)),
    skills: entry.skills.flatMap((id) => {
      const skill = corpus.skills.find((candidate) => candidate.id === id);
      return skill ? [{ id, label: localize(skill.label, lang) }] : [];
    }),
  };
}

const byMostRecent = (a: Entry, b: Entry) =>
  b.period.start.localeCompare(a.period.start);

/** Les Expériences, de la plus récente à la plus ancienne. */
export function listExperiences(
  corpus: PublicCorpus,
  query: { lang: Lang; domain?: ExperienceDomain; skill?: string },
): ExperienceList {
  const data = corpus.experiences
    .filter((entry) => !query.domain || entry.domain === query.domain)
    .filter((entry) => !query.skill || entry.skills.includes(query.skill))
    .toSorted(byMostRecent)
    .map((entry) => toExperience(corpus, entry, query.lang));
  return { meta: { ...query, count: data.length }, data };
}

export function getExperience(
  corpus: PublicCorpus,
  id: string,
  query: { lang: Lang },
): Outcome {
  const ordered = corpus.experiences.toSorted(byMostRecent);
  const index = ordered.findIndex((experience) => experience.id === id);
  const entry = ordered[index];
  if (!entry) {
    return notFound(
      `/api/v1/experiences/${id}`,
      `Aucune Expérience ne porte l'identifiant ${id}.`,
      { available: corpus.experiences.map((experience) => experience.id) },
    );
  }
  const body: ExperienceDetail = {
    ...toExperience(corpus, entry, query.lang),
    ...neighbours(ordered, index, (neighbour) => ({
      id: neighbour.id,
      title: localize(neighbour.title, query.lang),
    })),
  };
  return { body };
}
