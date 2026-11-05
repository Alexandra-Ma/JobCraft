import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { backupDoneOn } from "@/corpus/backup";
import { createScheduler, type ScheduledTask } from "@/scheduler/scheduler";

let backups: string;
beforeEach(() => {
  backups = mkdtempSync(join(tmpdir(), "backups-"));
});
afterEach(() => rmSync(backups, { recursive: true, force: true }));

// 23:30 UTC on 4 November is already 5 November in Paris.
const now = new Date("2026-11-04T23:30:00Z");

describe("backupDoneOn", () => {
  it("is done when the folder of the day in Paris exists", () => {
    mkdirSync(join(backups, "2026-11-05"));
    expect(backupDoneOn(backups, now)).toBe(true);
  });

  it("is not done with only yesterday's folder, nor with none", () => {
    expect(backupDoneOn(backups, now)).toBe(false);
    mkdirSync(join(backups, "2026-11-04"));
    expect(backupDoneOn(backups, now)).toBe(false);
  });
});

describe("the two Tâches planifiées", () => {
  it("start independently, each from its own hour", () => {
    const started: string[] = [];
    const task = (name: string, hour: number): ScheduledTask => ({
      name,
      hour,
      doneToday: () => false,
      run: async () => {
        started.push(name);
      },
    });
    let instant = new Date("2026-11-05T02:00:00Z"); // 3 h in Paris
    const scheduler = createScheduler({
      tasks: [task("backup", 3), task("job-search", 8)],
      now: () => instant,
      log: () => {},
    });
    scheduler.check();
    expect(started).toEqual(["backup"]);
    instant = new Date("2026-11-05T07:00:00Z"); // 8 h in Paris
    scheduler.check();
    expect(started).toEqual(["backup", "job-search"]);
  });
});
