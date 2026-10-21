import type { Problem } from "@/api/problem";
import { CodeView } from "../code-view";

/** « /api/v1/projects/x » → « /projects/{id} », pour proposer les éléments existants. */
function itemRoute(instance: string): string | null {
  const match = /^\/api\/v1\/([a-z-]+)\/[^/]+$/.exec(instance);
  return match ? `/${match[1]}/{id}` : null;
}

export function ProblemView({
  problem,
  raw,
  availableRoutes,
  navigate,
}: {
  problem: Problem;
  raw: string;
  availableRoutes: string[];
  navigate: (path: string, values: Record<string, string>) => void;
}) {
  const route = itemRoute(problem.instance);
  const alternatives =
    route && availableRoutes.includes(route) && Array.isArray(problem.available)
      ? problem.available.filter((id): id is string => typeof id === "string")
      : [];
  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none">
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

      {route && alternatives.length > 0 ? (
        <section aria-labelledby="problem-alternatives">
          <h2
            id="problem-alternatives"
            className="m-0 mb-3 text-base font-semibold text-muted"
          >
            Identifiants disponibles
          </h2>
          <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
            {alternatives.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => navigate(route, { id })}
                  className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] bg-page px-[18px] text-left font-mono text-sm text-ink hover:text-accent"
                >
                  {id}
                  <span aria-hidden="true" className="text-accent">
                    →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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
