import { changeStatusAction } from "@/admin/candidature-tracking-actions";
import { candidaturesPath, newCandidaturePath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { ListStatusMenu } from "@/components/admin/candidature-tracking";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import {
  type CandidatureType,
  candidatureLabel,
  candidatureStatuses,
  candidatureStatusLabels,
  candidatureStore,
  undoDelay,
} from "@/corpus/candidature-store";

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

/** The type of a Candidature on its card, short: also a filter of the list. */
const typeBadges: Record<CandidatureType, string> = {
  annonce: "Annonce",
  spontanee: "spontanée",
  transmission: "Transmission",
};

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
  const items = candidatureStore()
    .tracked()
    .map((candidature) => {
      const label = candidatureLabel(candidature);
      const relances = candidature.relances.length;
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
        ]
          .filter(Boolean)
          .join(" · "),
        badges: [
          candidatureStatusLabels[candidature.status],
          typeBadges[candidature.type],
        ],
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
        <CollectionList
          title="Candidatures"
          basePath={candidaturesPath}
          newPath={newCandidaturePath}
          addLabel="Ajouter une Candidature"
          note="Les Candidatures à envoyer d'abord, puis de la dernière envoyée à la plus ancienne. Le statut se change sur chaque carte."
          groups={[{ items }]}
          filterable
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
