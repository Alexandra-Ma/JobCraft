import { corpusSections } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { pagePadding } from "@/components/admin/frame";
import { SectionList } from "@/components/admin/section-list";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** The Corpus tab on small screens: its sections, one tap away. */
export default async function CorpusSections() {
  await requireSession();
  const sections = corpusSections(corpusStore().readComplete());

  return (
    <main className={`max-w-5xl space-y-6 ${pagePadding}`}>
      <h1 className="text-3xl font-bold">Le Corpus</h1>
      <SectionList sections={sections} />
    </main>
  );
}
