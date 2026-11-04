import { saveEntry } from "@/admin/collection-actions";
import { requireSession } from "@/admin/session";
import { skillChoices } from "@/admin/skill-choices";
import { EntryPage } from "@/components/admin/entry-page";
import { ExperienceForm } from "@/components/admin/experience-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function NouvelleExperience() {
  await requireSession();
  const corpus = corpusStore().readComplete();

  return (
    <EntryPage
      title="Nouvelle Expérience"
      listPath="/admin/experiences"
      listTitle="Expériences"
    >
      <ExperienceForm
        action={saveEntry.bind(null, "experiences", null)}
        initial={{
          visibility: "public",
          domain: "tech",
          missions: [{}],
          skills: [],
        }}
        creating
        skills={skillChoices(corpus)}
      />
    </EntryPage>
  );
}
