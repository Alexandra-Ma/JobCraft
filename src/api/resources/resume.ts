import { z } from "zod";
import type { PublicCorpus } from "@/corpus/schema";
import { siteOrigin } from "@/site";
import type { Lang } from "../lang";
import { contactSchema, getContact } from "./contact";
import { educationSchema, listEducation } from "./education";
import { experienceSchema, listExperiences } from "./experiences";
import { getProfile, profileSchema } from "./profile";
import { listProjects, projectSchema } from "./projects";
import { skillCategorySchema } from "./skill-categories";
import { listSkills, skillSchema } from "./skills";

export const resumeSchema = z
  .object({
    profile: profileSchema,
    experiences: z.array(experienceSchema),
    skills: z.array(skillSchema),
    skillCategories: z.array(skillCategorySchema).meta({
      description: "Les Catégories des Compétences, dans l'ordre.",
    }),
    education: z.array(educationSchema),
    projects: z.array(projectSchema),
    contact: contactSchema,
  })
  .meta({ id: "Resume", description: "Tout le CV, en une seule réponse." });

export type Resume = z.infer<typeof resumeSchema>;

/** Le CV complet : les mêmes ressources que les autres Routes, réunies. */
export function getResume(corpus: PublicCorpus, query: { lang: Lang }): Resume {
  const skills = listSkills(corpus, query);
  return {
    profile: getProfile(corpus, query),
    experiences: listExperiences(corpus, query).data,
    skills: skills.data,
    skillCategories: skills.categories,
    education: listEducation(corpus, query).data,
    projects: listProjects(corpus, query).data,
    contact: getContact(corpus),
  };
}

const cecrlFluency: Record<string, string> = {
  A1: "Débutant",
  A2: "Élémentaire",
  B1: "Intermédiaire",
  B2: "Intermédiaire avancé",
  C1: "Avancé",
  C2: "Maîtrise",
};

/** Le CV au standard JSON Resume (https://jsonresume.org/schema). */
export function toJsonResume(resume: Resume) {
  const { profile, contact } = resume;
  const byCategory = (category: string) =>
    resume.skills.filter((skill) => skill.category === category);
  const absolute = (url: string) =>
    url.startsWith("/") ? `${siteOrigin}${url}` : url;

  return {
    $schema:
      "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics: {
      name: profile.name,
      label: profile.title,
      image: absolute(profile.photo.url),
      email: contact.email,
      url: siteOrigin,
      summary: profile.summary,
      location: { city: profile.location, countryCode: "FR" },
      profiles: contact.links.map((link) => ({
        network: link.label,
        url: link.url,
      })),
    },
    work: resume.experiences.map((experience) => ({
      name: experience.employer.name,
      position: experience.title,
      location: experience.employer.location,
      startDate: experience.period.start,
      ...(experience.period.end ? { endDate: experience.period.end } : {}),
      ...(experience.context ? { summary: experience.context } : {}),
      highlights: experience.missions,
    })),
    education: resume.education.map((entry) => ({
      institution: entry.school.name,
      area: entry.title,
      endDate: String(entry.year),
    })),
    // One group per category of know-how or business; languages go apart (ADR 0007).
    skills: resume.skillCategories
      .filter((category) => category.nature !== "languages")
      .map((category) => ({
        name: category.label,
        keywords: byCategory(category.id).map((skill) => skill.label),
      })),
    languages: resume.skillCategories
      .filter((category) => category.nature === "languages")
      .flatMap((category) => byCategory(category.id))
      .map((skill) => ({
        language: skill.label,
        fluency: skill.level
          ? `${skill.level} (${cecrlFluency[skill.level] ?? skill.level})`
          : "",
      })),
    projects: resume.projects.map((project) => ({
      name: project.title,
      description: project.tagline,
      highlights: project.challenges.map((challenge) => challenge.title),
      keywords: project.skills.map((skill) => skill.label),
      roles: [project.role],
      ...(project.period ? { startDate: project.period.start } : {}),
      ...(project.period?.end ? { endDate: project.period.end } : {}),
      ...(project.links[0] ? { url: project.links[0].url } : {}),
    })),
    meta: { canonical: `${siteOrigin}/api/v1/resume.json`, version: "v1.0.0" },
  };
}
