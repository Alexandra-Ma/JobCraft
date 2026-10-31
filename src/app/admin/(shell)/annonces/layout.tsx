import { annoncesPath, newAnnoncePath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import {
  annonceStatusLabels,
  annonceStore,
  deadStatuses,
} from "@/corpus/annonce-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** The Annonces (ADR 0009), the last added first; those no longer alive on request. */
export default async function AnnoncesLayout({
  children,
}: LayoutProps<"/admin/annonces">) {
  await requireSession();
  const items = annonceStore()
    .list()
    .map(({ id, annonce, status, createdAt, cvs }) => ({
      id: String(id),
      title: annonce.title,
      aside: day.format(new Date(createdAt)),
      detail: [
        annonce.company,
        annonce.plateforme,
        cvs.length > 0 ? `${cvs.length} CV` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      badges: [annonceStatusLabels[status]],
    }));

  return (
    <MasterDetail
      list={
        <CollectionList
          title="Annonces"
          basePath={annoncesPath}
          newPath={newAnnoncePath}
          addLabel="Ajouter une Annonce"
          note="De la dernière ajoutée à la plus ancienne."
          groups={[{ items }]}
          filterable
          defaultView={{
            label: "En cours",
            hiddenTags: deadStatuses.map(
              (status) => annonceStatusLabels[status],
            ),
          }}
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
