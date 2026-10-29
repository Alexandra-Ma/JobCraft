import { Download } from "lucide-react";
import { logout } from "@/admin/actions";
import { corpusSections } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { pagePadding } from "@/components/admin/frame";
import { SectionList } from "@/components/admin/section-list";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function AdminHome() {
  await requireSession();
  const sections = corpusSections(corpusStore().readComplete());

  return (
    <main className={`max-w-5xl space-y-8 ${pagePadding}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Backoffice</h1>
        {/* On large screens, the sidebar holds this button. */}
        <form action={logout} className="md:hidden">
          <button
            type="submit"
            className="min-h-11 rounded-full bg-surface px-5 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
          >
            Se déconnecter
          </button>
        </form>
      </div>
      <section className="space-y-3">
        <h2 id="corpus" className="text-xl font-semibold">
          Le Corpus
        </h2>
        <SectionList sections={sections} labelledBy="corpus" />
      </section>
      <section aria-labelledby="sauvegarde" className="space-y-3">
        <h2 id="sauvegarde" className="text-xl font-semibold">
          Sauvegarde
        </h2>
        <p className="text-muted">
          Le Corpus complet, public et privé, dans un fichier JSON. Les images
          n'y sont pas : elles sont dans les sauvegardes quotidiennes.
        </p>
        {/* A plain link: the route answers with a file, not a page. */}
        <a
          href="/admin/export"
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
        >
          <Download aria-hidden="true" size={16} strokeWidth={1.8} />
          Exporter le Corpus (JSON)
        </a>
      </section>
    </main>
  );
}
