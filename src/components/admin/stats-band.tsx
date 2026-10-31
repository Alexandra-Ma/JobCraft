"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { periodParam } from "@/admin/sections";
import {
  type Stats,
  type StatsPeriod,
  statsPeriodLabels,
  statsPeriods,
  statsTiles,
} from "@/corpus/candidature-stats";

/**
 * The statistics of a period (ticket 10), the period chosen by its links. `compact`:
 * in the narrow column of the Liste, three tiles a row.
 */
export function StatsBandView({
  stats,
  period,
  hrefOf,
  compact = false,
}: {
  stats: Record<StatsPeriod, Stats>;
  period: StatsPeriod;
  hrefOf: (period: StatsPeriod) => string;
  compact?: boolean;
}) {
  const shown = stats[period];
  return (
    <section
      aria-labelledby="statistiques"
      className="space-y-3 rounded-xl bg-surface p-3 shadow-[0_0_0_1px_var(--line)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="statistiques" className="text-base font-semibold">
          Statistiques
        </h2>
        <nav aria-label="Période des statistiques">
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
            {statsPeriods.map((choice) => (
              <li key={choice}>
                <Link
                  href={hrefOf(choice)}
                  scroll={false}
                  aria-current={choice === period ? "true" : undefined}
                  className="inline-flex min-h-8 items-center rounded-full bg-neutral px-3 text-xs font-semibold text-muted no-underline hover:text-accent aria-[current=true]:bg-accent-soft aria-[current=true]:text-accent"
                >
                  {statsPeriodLabels[choice]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <dl
        className={`m-0 grid gap-2 ${compact ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"}`}
      >
        {statsTiles.map((tile) => (
          <div key={tile.label} className="rounded-lg bg-page px-2.5 py-2">
            <dt className="text-xs text-muted">{tile.label}</dt>
            <dd className="m-0 text-xl font-bold tabular-nums">
              {tile.value(shown)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="m-0 text-xs text-muted">
        Hors Transmissions. Le taux : parmi les Candidatures envoyées sur la
        période, celles qui ont obtenu un entretien.
      </p>
    </section>
  );
}

/** The period in the address, « semaine » by default. */
export function periodOf(value: string | null | undefined): StatsPeriod {
  return statsPeriods.find((period) => period === value) ?? "semaine";
}

/** The band, its period read from the address and changed by its links, other parameters kept. */
export function StatsBand({
  stats,
  compact = false,
}: {
  stats: Record<StatsPeriod, Stats>;
  compact?: boolean;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const hrefOf = (period: StatsPeriod) => {
    const next = new URLSearchParams(params);
    next.set(periodParam, period);
    return `${pathname}?${next}`;
  };
  return (
    <StatsBandView
      stats={stats}
      period={periodOf(params.get(periodParam))}
      hrefOf={hrefOf}
      compact={compact}
    />
  );
}
