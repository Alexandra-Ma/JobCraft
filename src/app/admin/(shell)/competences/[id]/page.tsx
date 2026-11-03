import { notFound } from "next/navigation";
import { deleteEntry, saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import {
  categoryChoices,
  usedByChoices,
  usedByOf,
} from "@/admin/skill-choices";
import { usagesOf } from "@/admin/usages";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import { pagePadding } from "@/components/admin/frame";
import { SkillForm } from "@/components/admin/skill-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ModifierCompetence({
  params,
}: PageProps<"/admin/competences/[id]">) {
  await requireSession();
  const { id } = await params;
  const corpus = corpusStore().readComplete();
  const skill = corpus.skills.find((entry) => entry.id === id);
  if (!skill) notFound();

  return (
    <main className={`max-w-4xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title={skill.label.fr}
        listPath="/admin/competences"
        listTitle="Compétences"
        alwaysBack
      />
      <SkillForm
        action={saveEntry.bind(null, "skills", id)}
        initial={{ ...skill, usedBy: usedByOf(corpus, id) }}
        creating={false}
        categories={categoryChoices(corpus)}
        usedBy={usedByChoices(corpus)}
      />
      <DeleteForm
        action={deleteEntry.bind(null, "skills", id)}
        usages={usagesOf(corpus, "skills", id)}
        name="cette Compétence"
      />
    </main>
  );
}
