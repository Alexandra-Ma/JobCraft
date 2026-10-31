import Link from "next/link";
import { kanbanPath } from "@/admin/sections";
import { type Stats, statsTiles } from "@/corpus/candidature-stats";
import { Card } from "./card";

/** The home page's figures of the week (ticket 10), from Monday: the band of the Candidatures, short. */
export function WeekStats({ stats }: { stats: Stats }) {
  return (
    <Card
      id="cette-semaine"
      title="Cette semaine"
      aside={
        <Link href={kanbanPath} className="font-medium text-accent">
          Candidatures
        </Link>
      }
    >
      <dl className="m-0 grid grid-cols-3 gap-2 px-4 py-3">
        {statsTiles.map((tile) => (
          <div key={tile.label} className="rounded-lg bg-page px-2.5 py-2">
            <dt className="text-xs text-muted">{tile.label}</dt>
            <dd className="m-0 text-lg font-bold tabular-nums">
              {tile.value(stats)}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
