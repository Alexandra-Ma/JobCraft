import { List, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { typeBadges } from "@/admin/candidature-badges";
import {
  candidaturesPath,
  kanbanPath,
  listTagParam,
  newCandidaturePath,
  periodParam,
} from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { pagePadding } from "@/components/admin/frame";
import {
  KanbanBoard,
  type KanbanCard,
  type KanbanColumn,
} from "@/components/admin/kanban-board";
import { StatsBand } from "@/components/admin/stats-band";
import { statsByPeriod } from "@/corpus/candidature-stats";
import {
  type CandidatureStatus,
  candidatureLabel,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureStore,
  parisToday,
  type TrackedCandidature,
  undoDelay,
} from "@/corpus/candidature-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Paris",
});

/** A declared date, `YYYY-MM-DD`, as a day in Paris. */
const dayOf = (date: string) => day.format(new Date(`${date}T12:00:00`));

/** The columns, in the order of a Candidature's life; refused and given up together. */
const layout: { key: string; title: string; statuses: CandidatureStatus[] }[] =
  [
    { key: "a-envoyer", title: "À envoyer", statuses: ["a-envoyer"] },
    { key: "envoyee", title: "Envoyée", statuses: ["envoyee"] },
    { key: "relancee", title: "Relancée", statuses: ["relancee"] },
    { key: "entretien", title: "Entretien", statuses: ["entretien"] },
    { key: "offre", title: "Offre", statuses: ["offre"] },
    {
      key: "cloturees",
      title: "Clôturées",
      statuses: ["refusee", "abandonnee"],
    },
  ];

const statusOptions = candidatureStatuses.map((status) => ({
  value: status,
  label: candidatureStatusLabels[status],
}));

const pill =
  "inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold no-underline aria-[current=true]:bg-accent-soft aria-[current=true]:text-accent";

function cardOf(candidature: TrackedCandidature): KanbanCard {
  const relances = candidature.relances.length;
  return {
    id: candidature.id,
    href: `${candidaturesPath}/${candidature.id}`,
    label: candidatureLabel(candidature),
    detail: [
      candidature.sentAt
        ? `Envoyée le ${dayOf(candidature.sentAt)}`
        : candidature.offerDate
          ? `Offre du ${dayOf(candidature.offerDate)}`
          : "",
      candidature.cv ? `CV : ${candidature.cv.name}` : "Sans CV",
      relances > 0 ? `${relances} relance${relances > 1 ? "s" : ""}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
    typeBadge: typeBadges[candidature.type],
    status: candidature.status,
    relancable:
      candidature.status === "envoyee" || candidature.status === "relancee",
  };
}

/**
 * The Kanban of the Candidatures (ticket 08), their default view. Filtered by type
 * with `?badge=`, the same filter as the Liste: the link from one to the other keeps it.
 */
export default async function Kanban({
  searchParams,
}: PageProps<"/admin/candidatures/kanban">) {
  await requireSession();
  const chosen = (await searchParams)[listTagParam];
  const types = Object.values(typeBadges);
  const type =
    typeof chosen === "string" && types.includes(chosen) ? chosen : undefined;
  const candidatures = candidatureStore()
    .tracked()
    .filter((row) => type === undefined || typeBadges[row.type] === type);
  const columns: KanbanColumn[] = layout.map((column) => ({
    key: column.key,
    title: column.title,
    zones: column.statuses.map((status) => ({
      status,
      label: candidatureStatusLabels[status],
      cards: candidatures.filter((row) => row.status === status).map(cardOf),
    })),
  }));
  // The type filter and the period of the statistics go along to the Liste.
  const period = (await searchParams)[periodParam];
  const withType = (href: string, badge?: string) => {
    const query = new URLSearchParams();
    if (badge) query.set(listTagParam, badge);
    if (typeof period === "string") query.set(periodParam, period);
    return query.size > 0 ? `${href}?${query}` : href;
  };

  return (
    <main className={`space-y-6 ${pagePadding}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">
          Candidatures{" "}
          <span className="font-medium text-muted">{candidatures.length}</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href={withType(candidaturesPath, type)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
          >
            <List aria-hidden="true" size={16} strokeWidth={2} />
            Voir la Liste
          </Link>
          <Link
            href={newCandidaturePath}
            aria-label="Ajouter une Candidature"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
          >
            <Plus aria-hidden="true" size={16} strokeWidth={2} />
            Ajouter
          </Link>
        </div>
      </div>
      {/* It reads the period in the address: rendered on the client only. */}
      <Suspense fallback={null}>
        <StatsBand
          stats={statsByPeriod(candidatureStore().statsEvents(), parisToday())}
        />
      </Suspense>
      <nav aria-label="Filtrer par type" className="flex flex-wrap gap-1.5">
        <Link
          href={kanbanPath}
          aria-current={type === undefined}
          className={`${pill} bg-neutral text-muted`}
        >
          Tous les types
        </Link>
        {types.map((badge) => (
          <Link
            key={badge}
            href={withType(kanbanPath, badge)}
            aria-current={type === badge}
            className={`${pill} bg-neutral text-muted`}
          >
            {badge}
          </Link>
        ))}
      </nav>
      <p className="text-sm text-muted">
        <span className="md:hidden">
          Changez le statut d'une Candidature par le menu de sa carte.
        </span>
        <span className="hidden md:inline">
          Glissez une carte d'une colonne à l'autre, ou changez son statut par
          son menu. Glissée sur « Relancée », c'est une relance de plus.
        </span>
      </p>
      <KanbanBoard
        columns={columns}
        statuses={statusOptions}
        undoMs={undoDelay}
      />
    </main>
  );
}
