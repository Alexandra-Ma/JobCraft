import { notFound } from "next/navigation";
import { deleteEntry, saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import {
  categoryChoices,
  usedByChoices,
  usedByOf,
} from "@/admin/skill-choices";
import { usagesOf } from "@/admin/usages";
import { DeleteForm } from "@/components/admin/delete-form";
import { EntryPage } from "@/components/admin/entry-page";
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
    <EntryPage
      title={skill.label.fr}
      listPath="/admin/competences"
      listTitle="Compétences"
    >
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
    </EntryPage>
  );
}
