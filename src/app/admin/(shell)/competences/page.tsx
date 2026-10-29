import { categoryLabels } from "@/admin/labels";
import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { skillCategories } from "@/corpus/schema";
import { corpusStore } from "@/corpus/store";

export default async function Competences() {
  await requireSession();
  const { skills } = corpusStore().readComplete();
  const groups = skillCategories.map((category) => ({
    title: categoryLabels[category],
    items: skills
      .filter((skill) => skill.category === category)
      .map((skill) => ({
        id: skill.id,
        title: skill.label.fr,
        detail: [skill.level, skill.aliases?.join(", ")]
          .filter(Boolean)
          .join(" · "),
        visibility: skill.visibility,
      })),
  }));

  return (
    <CollectionList
      title="Compétences"
      basePath="/admin/competences"
      addLabel="Ajouter une Compétence"
      note="Rangées par catégorie, dans l'ordre affiché sur le site."
      groups={groups}
      reorderable="skills"
    />
  );
}
