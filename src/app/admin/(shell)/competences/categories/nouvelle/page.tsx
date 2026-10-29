import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { CategoryForm } from "@/components/admin/category-form";
import { EntryHeader } from "@/components/admin/collection-list";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleCategorie() {
  await requireSession();

  return (
    <div className="space-y-8">
      <EntryHeader
        title="Nouvelle Catégorie"
        listPath="/admin/competences/categories"
        listTitle="Catégories"
      />
      <CategoryForm
        action={saveEntry.bind(null, "skillCategories", null)}
        initial={{ nature: "skills" }}
        creating
      />
    </div>
  );
}
