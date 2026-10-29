import { notFound } from "next/navigation";
import { deleteEntry, saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { settingChoices } from "@/admin/setting-choices";
import { skillChoices } from "@/admin/skill-choices";
import { usagesOf } from "@/admin/usages";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import { ProjectForm } from "@/components/admin/project-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ModifierProjet({
  params,
}: PageProps<"/admin/projets/[id]">) {
  await requireSession();
  const { id } = await params;
  const corpus = corpusStore().readComplete();
  const { projects, experiences } = corpus;
  const project = projects.find((entry) => entry.id === id);
  if (!project) notFound();

  return (
    <div className="space-y-8">
      <EntryHeader
        title={project.title.fr}
        listPath="/admin/projets"
        listTitle="Projets"
      />
      <ProjectForm
        action={saveEntry.bind(null, "projects", id)}
        initial={project}
        creating={false}
        skills={skillChoices(corpus)}
        experiences={settingChoices(experiences)}
      />
      <DeleteForm
        action={deleteEntry.bind(null, "projects", id)}
        usages={usagesOf(corpusStore().readComplete(), "projects", id)}
        name="ce Projet"
      />
    </div>
  );
}
