import { corpusSections } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { AdminSidebar, AdminTabBar } from "@/components/admin/shell";
import { corpusStore } from "@/corpus/store";

/**
 * The Backoffice frame: a sidebar on large screens, a tab bar at the bottom on small ones.
 * Each page still checks the session itself; this one guards the counts it reads.
 */
export default async function ShellLayout({ children }: LayoutProps<"/admin">) {
  await requireSession();
  const sections = corpusSections(corpusStore().readComplete());

  return (
    <div className="flex min-h-dvh">
      <AdminSidebar sections={sections} />
      <div className="min-w-0 flex-1 px-4 pt-8 pb-28 text-sm sm:px-8 md:pb-10">
        <div className="mx-auto w-full max-w-5xl">{children}</div>
      </div>
      <AdminTabBar sections={sections} />
    </div>
  );
}
