import { searchesPath } from "@/admin/sections";
import type { Tone } from "@/admin/status-tones";
import type {
  JournalEntry,
  LaunchState,
  LaunchTrigger,
} from "@/corpus/search-run-store";
import { type Column, DataTable } from "./data-table";
import { StatusBadge } from "./status-badge";

const when = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

const triggerLabels: Record<LaunchTrigger, string> = {
  manual: "manuelle",
  job: "job",
};

const states: Record<LaunchState, { label: string; tone: Tone }> = {
  running: { label: "en cours", tone: "accent" },
  done: { label: "terminée", tone: "success" },
  failed: { label: "en échec", tone: "danger" },
  interrupted: { label: "interrompue", tone: "warning" },
};

const columns: Column<JournalEntry>[] = [
  {
    col: "date",
    label: "Date",
    cell: (entry) => (
      <time dateTime={entry.startedAt}>
        {when.format(new Date(entry.startedAt))}
      </time>
    ),
  },
  {
    col: "trigger",
    label: "Type",
    cell: (entry) => triggerLabels[entry.trigger],
  },
  {
    col: "plateformes",
    label: "Plateformes",
    wrap: true,
    cell: (entry) =>
      entry.plateformes.length > 0 ? entry.plateformes.join(", ") : "—",
  },
  { col: "created", label: "Annonces créées", cell: (entry) => entry.created },
  {
    col: "state",
    label: "État",
    wrap: true,
    cell: (entry) => (
      <span className="space-y-1">
        <StatusBadge tone={states[entry.state].tone}>
          {states[entry.state].label}
        </StatusBadge>
        {entry.errors.map(({ plateforme, error }) => (
          <span
            key={`${plateforme} ${error}`}
            className="block text-sm text-error"
          >
            {plateforme} : {error}
          </span>
        ))}
      </span>
    ),
  },
];

/** The Journal des recherches: each Recherche of the last 90 days, the latest first. */
export function SearchJournal({ entries }: { entries: JournalEntry[] }) {
  return (
    <section aria-labelledby="journal" className="space-y-3">
      <h2 id="journal" className="text-lg font-semibold">
        Journal des recherches
      </h2>
      <DataTable
        caption="Journal des recherches"
        columns={columns}
        rows={entries}
        rowKey={(entry) => String(entry.id)}
        sort={{ col: "date", order: "desc" }}
        hrefOf={() => searchesPath}
        empty="Aucune Recherche ces 90 derniers jours."
      />
    </section>
  );
}
