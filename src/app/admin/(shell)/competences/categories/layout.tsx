import { natureLabels } from "@/admin/labels";
import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function CategoriesLayout({
  children,
}: LayoutProps<"/admin/competences/categories">) {
  await requireSession();
  const { skillCategories, skills } = corpusStore().readComplete();
  const items = skillCategories.map((category) => {
    const count = skills.filter(
      (skill) => skill.category === category.id,
    ).length;
    return {
      id: category.id,
      title: category.label.fr,
      aside: category.symbol,
      detail: count === 1 ? "1 Compétence" : `${count} Compétences`,
      badges: [natureLabels[category.nature]],
    };
  });

  return (
    <MasterDetail
      list={
        <CollectionList
          title="Catégories"
          basePath="/admin/competences/categories"
          addLabel="Ajouter une Catégorie"
          note="Dans l'ordre affiché sur le site."
          groups={[{ items }]}
          reorderable="skillCategories"
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
