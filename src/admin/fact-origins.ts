import type { Corpus } from "@/corpus/schema";
import type { GeneratedCv, Report } from "@/generator/cv";
import { factIndex } from "@/generator/facts";

/** Where a Fait comes from: its text, the element of the Corpus, and its page. */
export type FactOrigin = { text: string; element: string; href: string };
export type FactOrigins = Record<string, FactOrigin>;

/** The Faits a CV and its report cite. */
function citedFacts(cv: GeneratedCv, report?: Report): string[] {
  const paths = new Set<string>();
  const add = (facts: string[]) => {
    for (const fact of facts) paths.add(fact);
  };
  if ("facts" in cv.summary) add(cv.summary.facts);
  for (const section of cv.sections) {
    if (section.kind !== "experience") continue;
    for (const item of section.items) {
      for (const bullet of item.bullets) {
        if ("facts" in bullet) add(bullet.facts);
      }
    }
  }
  for (const keyword of report?.keywords ?? []) add(keyword.facts);
  return [...paths];
}

/**
 * Where each Fait cited by a CV comes from: its text, the element of the Corpus it
 * belongs to, and the page to change it. A Fait gone from the Corpus is left out.
 */
export function factOrigins(
  corpus: Corpus,
  cv: GeneratedCv,
  report?: Report,
  /** Faits the review can come to cite: those of the bullets it offers to add. */
  offered: string[] = [],
): FactOrigins {
  return originsOf(corpus, [...citedFacts(cv, report), ...offered]);
}

/** Where these Faits come from; one gone from the Corpus is left out. */
export function originsOf(corpus: Corpus, paths: string[]): FactOrigins {
  const texts = factIndex(corpus);
  const origins: FactOrigins = {};
  for (const path of new Set(paths)) {
    const text = texts.get(path);
    const [collection, id = ""] = path.split("/");
    const origin = (element: string, href: string) => {
      if (text) origins[path] = { text, element, href };
    };
    switch (collection) {
      case "profile":
        origin("Profil", "/admin/profil-et-contact");
        break;
      case "experiences": {
        const experience = corpus.experiences.find((e) => e.id === id);
        origin(
          `Expérience « ${experience?.title.fr ?? id} »`,
          `/admin/experiences/${id}`,
        );
        break;
      }
      case "skills": {
        const skill = corpus.skills.find((s) => s.id === id);
        origin(
          `Compétence « ${skill?.label.fr ?? id} »`,
          `/admin/competences/${id}`,
        );
        break;
      }
      case "education": {
        const entry = corpus.education.find((e) => e.id === id);
        origin(
          `Formation « ${entry?.title.fr ?? id} »`,
          `/admin/formation/${id}`,
        );
        break;
      }
      case "projects": {
        const project = corpus.projects.find((p) => p.id === id);
        origin(`Projet « ${project?.title.fr ?? id} »`, `/admin/projets/${id}`);
        break;
      }
    }
  }
  return origins;
}
