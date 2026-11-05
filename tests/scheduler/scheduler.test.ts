import { afterEach, describe, expect, it, vi } from "vitest";
import { parisDay, parisHour } from "@/lib/paris-time";
import { isDue } from "@/scheduler/due";
import { createScheduler, type ScheduledTask } from "@/scheduler/scheduler";

const at = (instant: string) => new Date(instant);

describe("Paris time", () => {
  it("gives the day and hour in Paris, not in UTC", () => {
    // 23:30 UTC on 4 November is 00:30 on 5 November in Paris (UTC+1).
    expect(parisDay(at("2026-11-04T23:30:00Z"))).toBe("2026-11-05");
    expect(parisHour(at("2026-11-04T23:30:00Z"))).toBe(0);
  });

  it("follows daylight saving time", () => {
    // Summer (UTC+2) and winter (UTC+1), around the changes of 2026.
    expect(parisHour(at("2026-03-29T06:00:00Z"))).toBe(8);
    expect(parisHour(at("2026-03-28T07:00:00Z"))).toBe(8);
    expect(parisHour(at("2026-10-25T07:00:00Z"))).toBe(8);
    expect(parisHour(at("2026-10-24T06:00:00Z"))).toBe(8);
  });
});

describe("isDue", () => {
  const base = { hour: 8, doneToday: false, attemptedOn: undefined };

  it("is not due before its hour in Paris", () => {
    expect(isDue({ ...base, now: at("2026-11-05T06:59:00Z") })).toBe(false);
  });

  it("is due from its hour in Paris, until the end of the day", () => {
    expect(isDue({ ...base, now: at("2026-11-05T07:00:00Z") })).toBe(true);
    expect(isDue({ ...base, now: at("2026-11-05T22:59:00Z") })).toBe(true);
  });

  it("is not due once done today", () => {
    expect(
      isDue({ ...base, doneToday: true, now: at("2026-11-05T09:00:00Z") }),
    ).toBe(false);
  });

  it("is not due when already tried today, but is when tried yesterday", () => {
    const now = at("2026-11-05T09:00:00Z");
    expect(isDue({ ...base, now, attemptedOn: "2026-11-05" })).toBe(false);
    expect(isDue({ ...base, now, attemptedOn: "2026-11-04" })).toBe(true);
  });

  it("counts the day in Paris: just after midnight there, yesterday's attempt is old", () => {
    expect(
      isDue({
        hour: 0,
        doneToday: false,
        attemptedOn: "2026-11-04",
        now: at("2026-11-04T23:30:00Z"),
      }),
    ).toBe(true);
  });
});

describe("createScheduler", () => {
  afterEach(() => vi.restoreAllMocks());

  /** A task that records its runs; it ends when `finish` is called. */
  function task(overrides: Partial<ScheduledTask> = {}) {
    const runs: (() => void)[] = [];
    const scheduled: ScheduledTask = {
      name: "job-search",
      hour: 8,
      doneToday: () => false,
      run: () => new Promise<void>((resolve) => runs.push(resolve)),
      ...overrides,
    };
    return { scheduled, runs };
  }

  it("starts a due task once, and not again the same day", async () => {
    const { scheduled, runs } = task();
    let now = at("2026-11-05T07:00:00Z");
    const scheduler = createScheduler({
      tasks: [scheduled],
      now: () => now,
      log: () => {},
    });
    scheduler.check();
    expect(runs).toHaveLength(1);
    runs[0]?.();
    await Promise.resolve();
    now = at("2026-11-05T08:00:00Z");
    scheduler.check();
    expect(runs).toHaveLength(1);
    // The next day, it is due again.
    now = at("2026-11-06T08:00:00Z");
    scheduler.check();
    expect(runs).toHaveLength(2);
  });

  it("does not start a task before its hour, nor one done today", () => {
    const early = task();
    const done = task({ name: "backup", doneToday: () => true });
    const scheduler = createScheduler({
      tasks: [early.scheduled, done.scheduled],
      now: () => at("2026-11-05T06:00:00Z"),
      log: () => {},
    });
    scheduler.check();
    expect(early.runs).toHaveLength(0);
    expect(done.runs).toHaveLength(0);
  });

  it("does not start a task still running, even on a new day", () => {
    const { scheduled, runs } = task();
    let now = at("2026-11-05T22:00:00Z");
    const scheduler = createScheduler({
      tasks: [scheduled],
      now: () => now,
      log: () => {},
    });
    scheduler.check();
    now = at("2026-11-06T08:00:00Z");
    scheduler.check();
    expect(runs).toHaveLength(1);
  });

  it("skips a task whose state cannot be read, and says so", () => {
    const { scheduled, runs } = task({
      doneToday: () => {
        throw new Error("base verrouillée");
      },
    });
    const log = vi.fn();
    createScheduler({
      tasks: [scheduled],
      now: () => at("2026-11-05T09:00:00Z"),
      log,
    }).check();
    expect(runs).toHaveLength(0);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("base verrouillée"),
    );
  });
});

describe("register", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("@/scheduler/start");
    vi.resetModules();
  });

  async function registerWith(env: Record<string, string>) {
    const startScheduler = vi.fn();
    vi.doMock("@/scheduler/start", () => ({ startScheduler }));
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    const { register } = await import("@/instrumentation");
    await register();
    return startScheduler;
  }

  it("starts nothing without SCHEDULER=on", async () => {
    const start = await registerWith({ NEXT_RUNTIME: "nodejs", SCHEDULER: "" });
    expect(start).not.toHaveBeenCalled();
  });

  it("starts nothing on the Edge runtime, nor during the build", async () => {
    expect(
      await registerWith({ NEXT_RUNTIME: "edge", SCHEDULER: "on" }),
    ).not.toHaveBeenCalled();
    vi.resetModules();
    expect(
      await registerWith({
        NEXT_RUNTIME: "nodejs",
        SCHEDULER: "on",
        NEXT_PHASE: "phase-production-build",
      }),
    ).not.toHaveBeenCalled();
  });

  it("starts the scheduler on a Node.js server with SCHEDULER=on", async () => {
    const start = await registerWith({
      NEXT_RUNTIME: "nodejs",
      SCHEDULER: "on",
      NEXT_PHASE: "phase-production-server",
    });
    expect(start).toHaveBeenCalledOnce();
  });
});
