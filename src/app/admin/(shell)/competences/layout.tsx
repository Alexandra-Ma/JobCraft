import { categoryLabels } from "@/admin/labels";
import { requireSession } from "@/admin/session";
import { badgesOf, CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import { skillCategories } from "@/corpus/schema";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function CompetencesLayout({
  children,
}: LayoutProps<"/admin/competences">) {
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
        badges: badgesOf(skill),
      })),
  }));

  return (
    <MasterDetail
      list={
        <CollectionList
          title="Compétences"
          basePath="/admin/competences"
          addLabel="Ajouter une Compétence"
          note="Rangées par catégorie, dans l'ordre affiché sur le site."
          groups={groups}
          reorderable="skills"
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
