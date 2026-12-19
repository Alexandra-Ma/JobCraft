import type { Corpus } from "@/corpus/schema";
import type { Bullet, Cible, CvDraft, GeneratedCv, Report } from "./cv";
import { byRecency, educationItem, experienceItem } from "./cv-catalog";
import { factIndex } from "./facts";

/** Lower case, without accents, to compare names. */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/**
 * Builds the CV from what the Provider proposed, keeping only what the Corpus backs
 * (the safeguard against invention, spec of the generator):
 * - an unknown identifier is set aside;
 * - every Experience of the Corpus is there: detailed by the Provider, or mentioned;
 * - employer, place, dates, school, year and contact details come from the Corpus;
 * - a job title outside the Corpus title and its variants is replaced by the Corpus title;
 * - a Skill must exist (identifier, name or synonym);
 * - a bullet must cite at least one Fait, and only known Faits.
 * What was set aside is listed in the report.
 */
export function mergeDraft(
  corpus: Corpus,
  draft: CvDraft,
  cible: Cible,
): { cv: GeneratedCv; report: Report } {
  const facts = factIndex(corpus);
  const removed: string[] = [];
  const known = (paths: string[]) => paths.filter((path) => facts.has(path));

  const bullet = (
    text: string,
    paths: string[],
    where: string,
  ): Bullet | null => {
    const cited = known(paths);
    if (
      text.trim() === "" ||
      cited.length === 0 ||
      cited.length < paths.length
    ) {
      removed.push(`Puce sans Fait du Corpus (${where}) : « ${text} »`);
      return null;
    }
    return { text, facts: cited };
  };

  // Titles the Corpus allows: the profile's, and every Experience's with its variants.
  const titles = [
    corpus.profile.title.fr,
    ...corpus.experiences.flatMap((experience) => [
      experience.title.fr,
      ...(experience.titleVariants ?? []).map((variant) => variant.fr),
    ]),
  ];
  const allowedTitle = (title: string) =>
    titles.find((candidate) => fold(candidate) === fold(title));
  const title = allowedTitle(draft.title) ?? corpus.profile.title.fr;
  if (!allowedTitle(draft.title)) {
    removed.push(`Intitulé hors du Corpus remplacé : « ${draft.title} »`);
  }

  // Without a backed summary, the profile's own.
  const summary: Bullet = bullet(
    draft.summary.text,
    draft.summary.facts,
    "Profil",
  ) ?? { text: corpus.profile.summary.fr, facts: ["profile/summary"] };

  const detailedItems = draft.experiences.flatMap((proposed) => {
    const experience = corpus.experiences.find((e) => e.id === proposed.id);
    if (!experience) {
      removed.push(`Expérience inconnue : ${proposed.id}`);
      return [];
    }
    const variants = [
      experience.title.fr,
      ...(experience.titleVariants ?? []).map((variant) => variant.fr),
    ];
    const chosen = variants.find((v) => fold(v) === fold(proposed.title));
    if (!chosen) {
      removed.push(
        `Intitulé hors du Corpus remplacé (${experience.id}) : « ${proposed.title} »`,
      );
    }
    return [
      experienceItem(
        experience,
        chosen ?? experience.title.fr,
        proposed.bullets.flatMap((proposedBullet) => {
          const kept = bullet(
            proposedBullet.text,
            proposedBullet.facts,
            experience.id,
          );
          return kept ? [kept] : [];
        }),
      ),
    ];
  });
  // The whole career shows (ADR 0016): the Experiences the Provider did not detail
  // are mentioned, without bullets, and all go from the most recent to the oldest.
  const detailed = new Set(detailedItems.map((item) => item.experienceId));
  const experienceItems = [
    ...detailedItems,
    ...corpus.experiences
      .filter((experience) => !detailed.has(experience.id))
      .map((experience) => experienceItem(experience)),
  ].sort(byRecency);

  // A Skill by its identifier, its names or its synonyms; languages go apart.
  const languageCategories = new Set(
    corpus.skillCategories
      .filter((category) => category.nature === "languages")
      .map((category) => category.id),
  );
  const skillIds = new Set<string>();
  for (const name of draft.skills) {
    const skill = corpus.skills.find((candidate) =>
      [
        candidate.id,
        candidate.label.fr,
        candidate.label.en ?? "",
        ...(candidate.aliases ?? []),
      ].some((other) => other !== "" && fold(other) === fold(name)),
    );
    if (skill) skillIds.add(skill.id);
    else removed.push(`Compétence inconnue : ${name}`);
  }
  const chosenSkills = corpus.skills.filter((skill) => skillIds.has(skill.id));

  const educationItems = draft.education.flatMap((id) => {
    const entry = corpus.education.find((candidate) => candidate.id === id);
    if (!entry) {
      removed.push(`Formation inconnue : ${id}`);
      return [];
    }
    return [educationItem(entry)];
  });

  const skills = chosenSkills
    .filter((skill) => !languageCategories.has(skill.category))
    .map((skill) => ({ skillId: skill.id, label: skill.label.fr }));
  const languages = chosenSkills
    .filter((skill) => languageCategories.has(skill.category))
    .map((skill) => ({
      skillId: skill.id,
      label: skill.label.fr,
      ...(skill.level ? { level: skill.level } : {}),
    }));

  // Expérience first, then Compétences, Formation, Langues (docs/regles-ats.md).
  const sections: GeneratedCv["sections"] = [];
  if (experienceItems.length > 0) {
    sections.push({ kind: "experience", items: experienceItems });
  }
  if (skills.length > 0) sections.push({ kind: "skills", skills });
  if (educationItems.length > 0) {
    sections.push({ kind: "education", items: educationItems });
  }
  if (languages.length > 0) sections.push({ kind: "languages", languages });

  // Every keyword of the Cible is reported, covered or not.
  const proposed = new Map(
    draft.keywords.map((keyword) => [fold(keyword.term), keyword]),
  );
  const terms = [
    ...cible.keywords,
    ...draft.keywords
      .map((keyword) => keyword.term)
      .filter(
        (term) =>
          !cible.keywords.some((keyword) => fold(keyword) === fold(term)),
      ),
  ];
  const keywords = terms.map((term) => ({
    term,
    facts: known(proposed.get(fold(term))?.facts ?? []),
  }));

  return {
    cv: {
      header: {
        name: corpus.profile.name,
        title,
        email: corpus.contact.email,
        ...(corpus.contact.phone ? { phone: corpus.contact.phone } : {}),
        links: corpus.contact.links.map((link) => ({
          label: link.label,
          url: link.url,
        })),
      },
      summary,
      sections,
      // Off by default: Alexandra asks for it CV by CV.
      photo: false,
    },
    report: {
      keywords,
      gaps: keywords
        .filter((keyword) => keyword.facts.length === 0)
        .map((keyword) => keyword.term),
      removed,
    },
  };
}
