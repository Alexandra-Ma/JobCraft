import { parisDay, parisHour } from "@/lib/paris-time";

/** What decides whether a Tâche planifiée should start now. */
export type DueCheck = {
  now: Date;
  /** The hour in Paris from which the task may run. */
  hour: number;
  /** Whether the task is already done today (read on disk or in the database). */
  doneToday: boolean;
  /** The day in Paris (`YYYY-MM-DD`) this server last tried it, if ever. */
  attemptedOn: string | undefined;
};

/**
 * A Tâche planifiée is due once its hour has come in Paris, when it is not done today
 * and this server has not tried it today: at most one attempt a day (ADR 0012).
 */
export function isDue({
  now,
  hour,
  doneToday,
  attemptedOn,
}: DueCheck): boolean {
  return parisHour(now) >= hour && !doneToday && attemptedOn !== parisDay(now);
}
