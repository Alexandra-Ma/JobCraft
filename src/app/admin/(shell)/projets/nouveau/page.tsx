import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { settingChoices } from "@/admin/setting-choices";
import { skillChoices } from "@/admin/skill-choices";
import { EntryHeader } from "@/components/admin/collection-list";
import { ProjectForm } from "@/components/admin/project-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouveauProjet() {
  await requireSession();
  const corpus = corpusStore().readComplete();
  const { experiences } = corpus;

  return (
    <div className="space-y-8">
      <EntryHeader
        title="Nouveau Projet"
        listPath="/admin/projets"
        listTitle="Projets"
      />
      <ProjectForm
        action={saveEntry.bind(null, "projects", null)}
        initial={{ visibility: "public", status: "in-progress" }}
        creating
        skills={skillChoices(corpus)}
        experiences={settingChoices(experiences)}
      />
    </div>
  );
}
