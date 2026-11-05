/** The calendar day in Paris of an instant, `YYYY-MM-DD`. */
export const parisDay = (instant: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(
    new Date(instant),
  );

/** A run from before the Recherches were recorded: when it ran. */
type DatedRun = { id: number; started_at: string; finished_at: string };

/** A Recherche rebuilt from the runs of one day, and the runs it gathers. */
export type DayLaunch = {
  started_at: string;
  finished_at: string;
  runIds: number[];
};

/**
 * The runs recorded before the Recherches, one Recherche « job » per day in Paris:
 * from the first start to the last end of the day, in the order of the days.
 */
export function launchesByDay(runs: readonly DatedRun[]): DayLaunch[] {
  const days = new Map<string, DayLaunch>();
  for (const run of runs) {
    const day = parisDay(run.started_at);
    const launch = days.get(day);
    if (!launch) {
      days.set(day, {
        started_at: run.started_at,
        finished_at: run.finished_at,
        runIds: [run.id],
      });
      continue;
    }
    if (run.started_at < launch.started_at) launch.started_at = run.started_at;
    if (run.finished_at > launch.finished_at) {
      launch.finished_at = run.finished_at;
    }
    launch.runIds.push(run.id);
  }
  return [...days.values()].toSorted((a, b) =>
    a.started_at.localeCompare(b.started_at),
  );
}
