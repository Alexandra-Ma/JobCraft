import { parisDay } from "@/lib/paris-time";
import { isDue } from "./due";

/** A Tâche planifiée: its hour in Paris, how to know it is done today, how to run it. */
export type ScheduledTask = {
  name: string;
  hour: number;
  doneToday: (now: Date) => boolean;
  /** Runs the task to its end; never rejects. */
  run: () => Promise<void>;
};

/**
 * Checks the Tâches planifiées: starts each one that is due, notes the attempt before
 * starting it, and never starts one that this server is still running.
 */
export function createScheduler({
  tasks,
  now,
  log,
}: {
  tasks: readonly ScheduledTask[];
  now: () => Date;
  log: (message: string) => void;
}) {
  const attempted = new Map<string, string>();
  const running = new Set<string>();

  return {
    check() {
      const instant = now();
      for (const task of tasks) {
        if (running.has(task.name)) continue;
        let doneToday: boolean;
        try {
          doneToday = task.doneToday(instant);
        } catch (error) {
          log(
            `Tâche planifiée ${task.name} : impossible de savoir si elle est faite (${error instanceof Error ? error.message : String(error)}).`,
          );
          continue;
        }
        const due = isDue({
          now: instant,
          hour: task.hour,
          doneToday,
          attemptedOn: attempted.get(task.name),
        });
        if (!due) continue;
        attempted.set(task.name, parisDay(instant));
        running.add(task.name);
        void task.run().finally(() => running.delete(task.name));
      }
    },
  };
}
