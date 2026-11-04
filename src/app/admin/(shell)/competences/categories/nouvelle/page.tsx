import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { CategoryForm } from "@/components/admin/category-form";
import { EntryPage } from "@/components/admin/entry-page";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleCategorie() {
  await requireSession();

  return (
    <EntryPage
      title="Nouvelle Catégorie"
      listPath="/admin/competences/categories"
      listTitle="Catégories"
    >
      <CategoryForm
        action={saveEntry.bind(null, "skillCategories", null)}
        initial={{ nature: "skills" }}
        creating
      />
    </EntryPage>
  );
}
