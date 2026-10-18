import type { Problem } from "@/api/problem";
import { CodeView } from "../code-view";

export function ProblemView({
  problem,
  raw,
}: {
  problem: Problem;
  raw: string;
}) {
  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14">
      <div className="flex flex-wrap items-start gap-6 sm:gap-8">
        <span
          aria-hidden="true"
          className="font-mono text-6xl leading-[0.9] font-medium tracking-[-0.04em] text-error sm:text-[88px]"
        >
          {problem.status}
        </span>
        <div className="min-w-0 flex-[1_1_380px]">
          <h1 className="m-0 text-3xl leading-tight font-bold tracking-[-0.03em] sm:text-[40px]">
            {problem.title}
          </h1>
          <p className="mt-3 max-w-[56ch] text-lg leading-relaxed text-body">
            {problem.detail}
          </p>
        </div>
      </div>

      <section aria-labelledby="problem-raw" className="flex flex-col gap-2.5">
        <h2 id="problem-raw" className="m-0 text-base font-semibold text-muted">
          Réponse brute{" "}
          <span className="font-mono text-[13px] font-normal">· RFC 9457</span>
        </h2>
        <CodeView code={raw} lang="json" />
      </section>
    </article>
  );
}
