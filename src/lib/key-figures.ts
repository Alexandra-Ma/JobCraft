import type { Experience } from "@/api/resources/experiences";
import type { Project } from "@/api/resources/projects";

/** Mois écoulés entre deux mois `AAAA-MM`. */
function monthsBetween(start: string, end: string): number {
  const [startYear = 0, startMonth = 0] = start.split("-").map(Number);
  const [endYear = 0, endMonth = 0] = end.split("-").map(Number);
  return (endYear - startYear) * 12 + (endMonth - startMonth);
}

/**
 * Les années pleines depuis la première Expérience du domaine tech, jusqu'au mois
 * courant (`AAAA-MM`). `null` sans Expérience tech, ou avant une année pleine.
 */
export function techYears(
  experiences: Experience[],
  currentMonth: string,
): number | null {
  const starts = experiences
    .filter((experience) => experience.domain === "tech")
    .map((experience) => experience.period.start)
    .sort();
  const first = starts[0];
  if (!first) return null;
  const years = Math.floor(monthsBetween(first, currentMonth) / 12);
  return years >= 1 ? years : null;
}

/** Le nombre de Projets présentés, et combien sont en ligne. */
export function projectCounts(projects: Project[]): {
  total: number;
  live: number;
} {
  return {
    total: projects.length,
    live: projects.filter((project) => project.status === "live").length,
  };
}

/** L'Expérience en cours (sans date de fin), la plus récente d'abord. */
export function currentExperience(
  experiences: Experience[],
): Experience | undefined {
  return experiences
    .filter((experience) => experience.period.end === null)
    .sort((a, b) => b.period.start.localeCompare(a.period.start))[0];
}
