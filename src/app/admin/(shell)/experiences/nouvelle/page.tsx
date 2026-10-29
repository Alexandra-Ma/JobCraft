import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { skillChoices } from "@/admin/skill-choices";
import { EntryHeader } from "@/components/admin/collection-list";
import { ExperienceForm } from "@/components/admin/experience-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleExperience() {
  await requireSession();
  const { skills } = corpusStore().readComplete();

  return (
    <div className="space-y-8">
      <EntryHeader
        title="Nouvelle Expérience"
        listPath="/admin/experiences"
        listTitle="Expériences"
      />
      <ExperienceForm
        action={saveEntry.bind(null, "experiences", null)}
        initial={{
          visibility: "public",
          domain: "tech",
          missions: [{}],
          skills: [],
        }}
        creating
        skills={skillChoices(skills)}
      />
    </div>
  );
}
