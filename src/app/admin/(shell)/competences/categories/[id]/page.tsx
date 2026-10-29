import { notFound } from "next/navigation";
import { deleteEntry, saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { usagesOf } from "@/admin/usages";
import { CategoryForm } from "@/components/admin/category-form";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ModifierCategorie({
  params,
}: PageProps<"/admin/competences/categories/[id]">) {
  await requireSession();
  const { id } = await params;
  const category = corpusStore()
    .readComplete()
    .skillCategories.find((entry) => entry.id === id);
  if (!category) notFound();

  return (
    <div className="space-y-8">
      <EntryHeader
        title={category.label.fr}
        listPath="/admin/competences/categories"
        listTitle="Catégories"
      />
      <CategoryForm
        action={saveEntry.bind(null, "skillCategories", id)}
        initial={category}
        creating={false}
      />
      <DeleteForm
        action={deleteEntry.bind(null, "skillCategories", id)}
        usages={usagesOf(corpusStore().readComplete(), "skillCategories", id)}
        name="cette Catégorie"
      />
    </div>
  );
}
