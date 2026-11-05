import { afterEach, describe, expect, it } from "vitest";
import { openSearchRunStore } from "@/corpus/search-run-store";
import { type CorpusStore, openCorpusStore } from "@/corpus/store";

const opened: CorpusStore[] = [];
afterEach(() => {
  for (const store of opened.splice(0)) store.close();
});

const at = (instant: string) => new Date(instant);

function fresh() {
  const corpus = openCorpusStore(":memory:");
  opened.push(corpus);
  return openSearchRunStore(corpus.connection());
}

/** Records a Recherche started at `start`, finished at `end` unless undefined. */
function launch(
  runs: ReturnType<typeof fresh>,
  trigger: "manual" | "job",
  start: string,
  end?: string,
) {
  const started = runs.startLaunch(trigger, at(start));
  if (!started.started) throw new Error("Une Recherche tourne déjà.");
  if (end) runs.finishLaunch(started.launchId, at(end));
}

// 5 November 2026: Paris is at UTC+1, so 8 h in Paris is 07:00 UTC.
const now = at("2026-11-05T15:00:00Z");

describe("finishedToday", () => {
  it("counts a Recherche finished today after 8 h, manual or job", () => {
    const manual = fresh();
    launch(manual, "manual", "2026-11-05T08:00:00Z", "2026-11-05T08:05:00Z");
    expect(manual.finishedToday(now, 8)).toBe(true);
    const job = fresh();
    launch(job, "job", "2026-11-05T07:00:00Z", "2026-11-05T07:05:00Z");
    expect(job.finishedToday(now, 8)).toBe(true);
  });

  it("does not count a Recherche started before 8 h in Paris", () => {
    const runs = fresh();
    launch(runs, "manual", "2026-11-05T06:59:00Z", "2026-11-05T07:10:00Z");
    expect(runs.finishedToday(now, 8)).toBe(false);
  });

  it("does not count a Recherche still running, nor an interrupted one", () => {
    const running = fresh();
    launch(running, "job", "2026-11-05T14:50:00Z");
    expect(running.finishedToday(now, 8)).toBe(false);
    const interrupted = fresh();
    launch(interrupted, "job", "2026-11-05T09:00:00Z");
    expect(interrupted.finishedToday(now, 8)).toBe(false);
  });

  it("does not count yesterday's Recherche", () => {
    const runs = fresh();
    launch(runs, "job", "2026-11-04T20:00:00Z", "2026-11-04T20:05:00Z");
    expect(runs.finishedToday(now, 8)).toBe(false);
  });
});
