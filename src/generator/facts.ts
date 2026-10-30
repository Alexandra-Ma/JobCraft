import type { Corpus } from "@/corpus/schema";

/**
 * A Fait of the Corpus, citable by its path: the collection, the identifier of its
 * element, then where it sits in it (`experiences/elloha/missions/2`). Identifiers are
 * unique within a collection only, hence the collection in front.
 */
export type Fact = { path: string; text: string };

/** Every Fait of the complete Corpus (private ones included), in French. */
export function listFacts(corpus: Corpus): Fact[] {
  const facts: Fact[] = [];
  const add = (path: string, text: string | undefined) => {
    if (text) facts.push({ path, text });
  };
  add("profile/title", corpus.profile.title.fr);
  add("profile/summary", corpus.profile.summary.fr);
  add("profile/tagline", corpus.profile.tagline.fr);
  for (const experience of corpus.experiences) {
    const at = `experiences/${experience.id}`;
    add(`${at}/title`, experience.title.fr);
    add(`${at}/context`, experience.context?.fr);
    experience.missions.forEach((mission, index) => {
      add(`${at}/missions/${index}`, mission.fr);
    });
    experience.achievements?.forEach((achievement, index) => {
      add(`${at}/achievements/${index}`, achievement.fr);
    });
    experience.titleVariants?.forEach((variant, index) => {
      add(`${at}/titleVariants/${index}`, variant.fr);
    });
  }
  for (const skill of corpus.skills) add(`skills/${skill.id}`, skill.label.fr);
  for (const entry of corpus.education) {
    add(`education/${entry.id}/title`, entry.title.fr);
  }
  for (const project of corpus.projects) {
    const at = `projects/${project.id}`;
    add(`${at}/title`, project.title.fr);
    add(`${at}/tagline`, project.tagline.fr);
    add(`${at}/role`, project.role.fr);
    add(`${at}/context`, project.context.fr);
    add(`${at}/contribution`, project.contribution.fr);
    add(`${at}/result`, project.result.fr);
    project.challenges.forEach((challenge, index) => {
      add(
        `${at}/challenges/${index}`,
        `${challenge.title.fr} : ${challenge.body.fr}`,
      );
    });
  }
  return facts;
}

/** The Faits by path, to check that a path cited by the LLM exists. */
export function factIndex(corpus: Corpus): Map<string, string> {
  return new Map(listFacts(corpus).map((fact) => [fact.path, fact.text]));
}
