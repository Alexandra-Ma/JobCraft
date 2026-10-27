import type { CorpusInput } from "../../../src/corpus/schema.ts";
import { contact } from "./contact.ts";
import { education } from "./education.ts";
import { experiences } from "./experiences.ts";
import { profile } from "./profile.ts";
import { projects } from "./projects.ts";
import { skills } from "./skills.ts";

/**
 * Le Corpus tel qu'il était écrit en TypeScript avant de passer en base : il a servi
 * de seed à la base de production, et sert désormais de fixture aux tests.
 */
export const fixtureCorpus: CorpusInput = {
  profile,
  skills,
  experiences,
  education,
  contact,
  projects,
};
