import { notFound } from "next/navigation";
import { deleteEntry, saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { skillChoices } from "@/admin/skill-choices";
import { usagesOf } from "@/admin/usages";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import { ExperienceForm } from "@/components/admin/experience-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ModifierExperience({
  params,
}: PageProps<"/admin/experiences/[id]">) {
  await requireSession();
  const { id } = await params;
  const corpus = corpusStore().readComplete();
  const { experiences } = corpus;
  const experience = experiences.find((entry) => entry.id === id);
  if (!experience) notFound();

  return (
    <div className="space-y-8">
      <EntryHeader
        title={experience.title.fr}
        listPath="/admin/experiences"
        listTitle="Expériences"
      />
      <ExperienceForm
        action={saveEntry.bind(null, "experiences", id)}
        initial={experience}
        creating={false}
        skills={skillChoices(corpus)}
      />
      <DeleteForm
        action={deleteEntry.bind(null, "experiences", id)}
        usages={usagesOf(corpusStore().readComplete(), "experiences", id)}
        name="cette Expérience"
      />
    </div>
  );
}
