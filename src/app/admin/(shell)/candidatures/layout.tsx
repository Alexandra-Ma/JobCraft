import { candidaturesPath, newAnnoncePath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import {
  candidatureLabel,
  candidatureStatusLabels,
  candidatureStore,
  candidatureTypeLabels,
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

/** The Candidatures: those still to send first, then the last sent first. */
export default async function CandidaturesLayout({
  children,
}: LayoutProps<"/admin/candidatures">) {
  await requireSession();
  const items = candidatureStore()
    .list()
    .map((candidature) => ({
      id: String(candidature.id),
      title: candidatureLabel(candidature),
      aside: candidature.sentAt ? dayOf(candidature.sentAt) : "",
      detail: [
        candidatureTypeLabels[candidature.type],
        candidature.cv ? `CV : ${candidature.cv.name}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      badges: [candidatureStatusLabels[candidature.status]],
    }));

  return (
    <MasterDetail
      list={
        <CollectionList
          title="Candidatures"
          basePath={candidaturesPath}
          // A Candidature answering an Annonce is created from it (ticket 05).
          newPath={newAnnoncePath}
          addLabel="Ajouter une Annonce"
          note="Les Candidatures à envoyer d'abord, puis de la dernière envoyée à la plus ancienne."
          groups={[{ items }]}
          filterable
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
