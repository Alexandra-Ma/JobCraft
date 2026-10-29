import { corpusSections } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { SectionList } from "@/components/admin/section-list";
import { corpusStore } from "@/corpus/store";

/** The Corpus tab on small screens: its sections, one tap away. */
export default async function CorpusSections() {
  await requireSession();
  const sections = corpusSections(corpusStore().readComplete());

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-bold">Le Corpus</h1>
      <SectionList sections={sections} />
    </main>
  );
}
