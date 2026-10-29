import { statusLabels } from "@/admin/labels";
import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { corpusStore } from "@/corpus/store";

export default async function Projets() {
  await requireSession();
  const { projects } = corpusStore().readComplete();
  const items = projects.map((project) => ({
    id: project.id,
    title: project.title.fr,
    detail: [
      statusLabels[project.status],
      project.featured ? "Projet phare" : "",
      project.draft ? "Contenu provisoire" : "",
    ]
      .filter(Boolean)
      .join(" · "),
    visibility: project.visibility,
  }));

  return (
    <CollectionList
      title="Projets"
      basePath="/admin/projets"
      newPath="/admin/projets/nouveau"
      addLabel="Ajouter un Projet"
      note="Dans l'ordre affiché sur le site."
      groups={[{ items }]}
      reorderable="projects"
    />
  );
}
