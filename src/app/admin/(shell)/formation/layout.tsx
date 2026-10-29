import { requireSession } from "@/admin/session";
import { badgesOf, CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function FormationLayout({
  children,
}: LayoutProps<"/admin/formation">) {
  await requireSession();
  const { education } = corpusStore().readComplete();
  const items = education
    .toSorted((a, b) => b.year - a.year)
    .map((entry) => ({
      id: entry.id,
      title: entry.title.fr,
      aside: String(entry.year),
      detail: entry.school.name,
      badges: badgesOf(entry),
    }));

  return (
    <MasterDetail
      list={
        <CollectionList
          title="Formation"
          basePath="/admin/formation"
          addLabel="Ajouter une Formation"
          note="Triée de la plus récente à la plus ancienne, comme sur le site."
          groups={[{ items }]}
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
