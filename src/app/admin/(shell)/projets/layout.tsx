import { badgesOf } from "@/admin/corpus-state";
import { statusLabels } from "@/admin/labels";
import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ProjetsLayout({
  children,
}: LayoutProps<"/admin/projets">) {
  await requireSession();
  const { projects } = corpusStore().readComplete();
  const items = projects.map((project) => ({
    id: project.id,
    title: project.title.fr,
    detail: statusLabels[project.status],
    badges: badgesOf(project),
  }));

  return (
    <MasterDetail
      list={
        <CollectionList
          title="Projets"
          basePath="/admin/projets"
          newPath="/admin/projets/nouveau"
          addLabel="Ajouter un Projet"
          note="Dans l'ordre affiché sur le site."
          groups={[{ items }]}
          reorderable="projects"
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
