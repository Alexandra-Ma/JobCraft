import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEntry, saveEntry } from "@/admin/collection-actions";
import { skillsPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { usagesOf } from "@/admin/usages";
import { CategoryForm } from "@/components/admin/category-form";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import { ReorderButtons } from "@/components/admin/order-column";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ModifierCategorie({
  params,
}: PageProps<"/admin/competences/categories/[id]">) {
  await requireSession();
  const { id } = await params;
  const corpus = corpusStore().readComplete();
  const category = corpus.skillCategories.find((entry) => entry.id === id);
  if (!category) notFound();
  const skills = corpus.skills.filter((skill) => skill.category === id);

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
      <section
        aria-labelledby="competences-de-la-categorie"
        className="space-y-3"
      >
        <h2 id="competences-de-la-categorie" className="text-xl font-bold">
          Ses Compétences{" "}
          <span className="font-medium text-muted">{skills.length}</span>
        </h2>
        {skills.length === 0 ? (
          <p className="text-muted">Aucune Compétence dans cette Catégorie.</p>
        ) : (
          <>
            <p className="text-muted">Dans leur ordre sur le site.</p>
            <ol
              aria-labelledby="competences-de-la-categorie"
              className="m-0 list-none divide-y divide-line-soft rounded-xl bg-surface p-0 shadow-[0_0_0_1px_var(--line)]"
            >
              {skills.map((skill, index) => (
                <li key={skill.id} className="flex items-center gap-1 pl-4">
                  <Link
                    href={`${skillsPath}/${skill.id}`}
                    className="min-w-0 flex-1 py-2 font-medium text-accent [overflow-wrap:anywhere]"
                  >
                    {skill.label.fr}
                  </Link>
                  <ReorderButtons
                    collection="skills"
                    id={skill.id}
                    title={skill.label.fr}
                    first={index === 0}
                    last={index === skills.length - 1}
                  />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      <DeleteForm
        action={deleteEntry.bind(null, "skillCategories", id)}
        usages={usagesOf(corpus, "skillCategories", id)}
        name="cette Catégorie"
      />
    </div>
  );
}
