import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { corpusStore } from "@/corpus/store";

export default async function Formation() {
  await requireSession();
  const { education } = corpusStore().readComplete();
  const items = education
    .toSorted((a, b) => b.year - a.year)
    .map((entry) => ({
      id: entry.id,
      title: entry.title.fr,
      detail: `${entry.school.name} · ${entry.year}`,
      visibility: entry.visibility,
    }));

  return (
    <CollectionList
      title="Formation"
      basePath="/admin/formation"
      addLabel="Ajouter une Formation"
      note="Triée de la plus récente à la plus ancienne, comme sur le site."
      groups={[{ items }]}
    />
  );
}
