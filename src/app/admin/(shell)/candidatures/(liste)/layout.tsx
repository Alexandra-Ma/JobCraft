import { Suspense } from "react";
import { typeBadges } from "@/admin/candidature-badges";
import { changeStatusAction } from "@/admin/candidature-tracking-actions";
import { candidaturesPath, newCandidaturePath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { ListStatusMenu } from "@/components/admin/candidature-tracking";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import { StatsBand } from "@/components/admin/stats-band";
import { statsByPeriod } from "@/corpus/candidature-stats";
import {
  candidatureLabel,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureStore,
  daysWithoutNews,
  isToRelance,
  parisToday,
  undoDelay,
} from "@/corpus/candidature-store";
import { settingsStore } from "@/corpus/settings-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** A declared date, `YYYY-MM-DD`, as a day in Paris. */
const dayOf = (date: string) => day.format(new Date(`${date}T12:00:00`));

/** The badge of a Candidature to follow up (ticket 09). */
const toRelanceBadge = "à relancer";

/** How long a Candidature has waited for news, on its card. */
const silence = (days: number) =>
  days === 0
    ? "sans nouvelle depuis aujourd'hui"
    : `${days}\u00a0jour${days > 1 ? "s" : ""} sans nouvelle`;

/** Every status, offered by the menu of each card. */
const statusOptions = candidatureStatuses.map((status) => ({
  value: status,
  label: candidatureStatusLabels[status],
}));

/**
 * The Candidatures (ticket 07): those still to send first, by the date of their offer,
 * then the last sent first. Each card tells its offer, its CV and its Relances, and
 * changes its status at once (« Annuler » undoes it). Status and type are its badges,
 * the filters of the list.
 */
export default async function CandidaturesLayout({
  children,
}: LayoutProps<"/admin/candidatures">) {
  await requireSession();
  const { relanceThreshold } = settingsStore().read();
  const items = candidatureStore()
    .tracked()
    .map((candidature) => {
      const label = candidatureLabel(candidature);
      const relances = candidature.relances.length;
      const waiting = daysWithoutNews(candidature);
      return {
        id: String(candidature.id),
        title: label,
        aside: candidature.sentAt ? dayOf(candidature.sentAt) : "",
        detail: [
          candidature.offerDate
            ? `Offre du ${dayOf(candidature.offerDate)}`
            : "",
          candidature.cv ? `CV\u00a0: ${candidature.cv.name}` : "Sans CV",
          relances > 0
            ? `${relances}\u00a0relance${relances > 1 ? "s" : ""}`
            : "",
          waiting === undefined ? "" : silence(waiting),
        ]
          .filter(Boolean)
          .join(" · "),
        badges: [
          candidatureStatusLabels[candidature.status],
          typeBadges[candidature.type],
          // Ticket 09: a filter of its own, also in the address.
          ...(isToRelance(candidature, relanceThreshold)
            ? [toRelanceBadge]
            : []),
        ],
        highlighted: [toRelanceBadge],
        action: (
          <ListStatusMenu
            action={changeStatusAction.bind(null, candidature.id)}
            current={candidature.status}
            statuses={statusOptions}
            label={label}
            undoMs={undoDelay}
          />
        ),
      };
    });

  return (
    <MasterDetail
      list={
        <div className="space-y-4">
          {/* It reads the period in the address: rendered on the client only. */}
          <Suspense fallback={null}>
            <StatsBand
              compact
              stats={statsByPeriod(
                candidatureStore().statsEvents(),
                parisToday(),
              )}
            />
          </Suspense>
          <CollectionList
            title="Candidatures"
            basePath={candidaturesPath}
            newPath={newCandidaturePath}
            addLabel="Ajouter une Candidature"
            note="Les Candidatures à envoyer d'abord, puis de la dernière envoyée à la plus ancienne. Le statut se change sur chaque carte."
            groups={[{ items }]}
            filterable
          />
        </div>
      }
    >
      {children}
    </MasterDetail>
  );
}
