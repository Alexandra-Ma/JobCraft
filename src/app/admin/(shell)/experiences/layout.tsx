import { badgesOf } from "@/admin/corpus-state";
import { domainLabels } from "@/admin/labels";
import { requireSession } from "@/admin/session";
import { CollectionList } from "@/components/admin/collection-list";
import { MasterDetail } from "@/components/admin/master-detail";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ExperiencesLayout({
  children,
}: LayoutProps<"/admin/experiences">) {
  await requireSession();
  const { experiences } = corpusStore().readComplete();
  const items = experiences
    .toSorted((a, b) => b.period.start.localeCompare(a.period.start))
    .map((experience) => ({
      id: experience.id,
      title: experience.employer.name,
      aside: `${experience.period.start} → ${experience.period.end ?? "en cours"}`,
      detail: experience.title.fr,
      badges: [domainLabels[experience.domain], ...badgesOf(experience)],
    }));

  return (
    <MasterDetail
      list={
        <CollectionList
          title="Expériences"
          basePath="/admin/experiences"
          addLabel="Ajouter une Expérience"
          note="Triées de la plus récente à la plus ancienne, comme sur le site."
          groups={[{ items }]}
          filterable
        />
      }
    >
      {children}
    </MasterDetail>
  );
}
