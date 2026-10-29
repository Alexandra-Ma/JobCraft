import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { corpusStore } from "@/corpus/store";

export default async function Experiences() {
  await requireSession();
  const { experiences } = corpusStore().readComplete();
  const items = experiences
    .toSorted((a, b) => b.period.start.localeCompare(a.period.start))
    .map((experience) => ({
      id: experience.id,
      title: experience.title.fr,
      detail: `${experience.employer.name} · ${experience.period.start} → ${experience.period.end ?? "en cours"}`,
      visibility: experience.visibility,
    }));

  return (
    <CollectionList
      title="Expériences"
      basePath="/admin/experiences"
      addLabel="Ajouter une Expérience"
      note="Triées de la plus récente à la plus ancienne, comme sur le site."
      groups={[{ items }]}
    />
  );
}
