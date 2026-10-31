import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import { type CvRow, cvStore } from "@/corpus/cv-store";
import { aimOf } from "@/generator/cv";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Paris",
});

const generationBadges: Record<CvRow["generation"], string[]> = {
  running: ["génération en cours"],
  done: [],
  failed: ["échec"],
  cancelled: ["annulée"],
};

export default async function CvLayout({ children }: LayoutProps<"/admin/cv">) {
  await requireSession();
  const items = cvStore()
    .list()
    .map((cv) => ({
      id: String(cv.id),
      title: cv.name,
      aside: day.format(new Date(cv.createdAt)),
      detail: cv.source
        ? `${cv.source.kind === "annonce" ? "Annonce" : "Cible"} · ${aimOf(cv.source).title}`
        : cv.copiedFrom
          ? `Copie de ${cv.copiedFrom.name}`
          : cv.origin === "imported"
            ? "PDF déposé"
            : "",
      badges:
        cv.origin === "imported"
          ? ["importé"]
          : [
              cv.status === "frozen" ? "figé" : "brouillon",
              ...generationBadges[cv.generation],
            ],
    }));

  return (
    <MasterDetail
      list={
        <CollectionList
          title="CV"
          basePath="/admin/cv"
          newPath="/admin/cv/nouveau"
          addLabel="Ajouter un CV"
          note="Du plus récent au plus ancien."
          groups={[{ items }]}
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
