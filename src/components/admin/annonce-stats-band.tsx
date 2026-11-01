import Link from "next/link";
import type { AnnonceStats } from "@/corpus/annonce-stats";
import {
  type StatsPeriod,
  statsPeriodLabels,
  statsPeriods,
} from "@/corpus/candidature-stats";

const percent = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 0,
});

const tiles: { label: string; value: (stats: AnnonceStats) => string }[] = [
  { label: "Ajoutées", value: (stats) => String(stats.added) },
  { label: "Retenues", value: (stats) => String(stats.kept) },
  {
    label: "Taux de transformation",
    value: (stats) =>
      stats.rate === undefined ? "–" : percent.format(stats.rate),
  },
  { label: "Écartées", value: (stats) => String(stats.setAside) },
  { label: "Non retenues", value: (stats) => String(stats.notKept) },
  { label: "Expirées", value: (stats) => String(stats.expired) },
];

/**
 * The statistics of the Annonces added in a period (2026-11-01): what became of them,
 * and Plateforme by Plateforme. The period is the page's (`?period=`), chosen by its
 * links; the band of the Candidatures looks the same.
 */
export function AnnonceStatsBand({
  stats,
  period,
  hrefOf,
}: {
  stats: AnnonceStats;
  period: StatsPeriod;
  hrefOf: (period: StatsPeriod) => string;
}) {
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
      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-lg bg-page px-2.5 py-2">
            <dt className="text-xs text-muted">{tile.label}</dt>
            <dd className="m-0 text-xl font-bold tabular-nums">
              {tile.value(stats)}
            </dd>
          </div>
        ))}
      </dl>
      {stats.byPlateforme.length > 0 ? (
        <table className="w-full max-w-xl text-sm">
          <caption className="pb-1 text-left text-xs font-semibold text-muted">
            Par Plateforme
          </caption>
          <thead>
            <tr className="border-b border-line-soft text-left text-xs text-muted">
              <th scope="col" className="py-1 pr-2 font-semibold">
                Plateforme
              </th>
              <th scope="col" className="px-2 py-1 text-right font-semibold">
                Annonces
              </th>
              <th scope="col" className="py-1 pl-2 text-right font-semibold">
                Retenues
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.byPlateforme.map((row) => (
              <tr
                key={row.name ?? ""}
                className="border-b border-line-soft last:border-b-0"
              >
                <th
                  scope="row"
                  className="py-1 pr-2 text-left font-medium [overflow-wrap:anywhere]"
                >
                  {row.name ?? "Sans Plateforme"}
                </th>
                <td className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
                  {row.added} · {percent.format(row.share)}
                </td>
                <td className="py-1 pl-2 text-right whitespace-nowrap tabular-nums">
                  {row.kept} · {percent.format(row.rate)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <p className="m-0 text-xs text-muted">
        Sur les Annonces ajoutées pendant la période. Le taux de
        transformation&nbsp;: la part qui a aujourd'hui sa Candidature.
      </p>
    </section>
  );
}
