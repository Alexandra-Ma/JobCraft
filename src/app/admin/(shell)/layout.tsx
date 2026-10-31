import { Suspense } from "react";
import { paletteItems } from "@/admin/palette-items";
import {
  candidatureSections,
  corpusSections,
  cvSection,
} from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { CommandPalette } from "@/components/admin/command-palette";
import { GenerationWatcher } from "@/components/admin/generations";
import { SaveBarSlot, saveBarHost } from "@/components/admin/save-bar";
import { AdminSidebar, AdminTabBar } from "@/components/admin/shell";
import { Toaster } from "@/components/admin/toaster";
import { UnsavedChangesGuard } from "@/components/admin/unsaved-changes";
import { annonceStore, deadStatuses } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/**
 * The Backoffice frame: a sidebar on large screens, a tab bar at the bottom on small ones.
 * Each page still checks the session itself; this one guards the counts it reads.
 */
export default async function ShellLayout({ children }: LayoutProps<"/admin">) {
  await requireSession();
  const corpus = corpusStore().readComplete();
  const sections = corpusSections(corpus);
  const cvs = cvStore().list();
  const annonces = annonceStore()
    .list()
    .filter((row) => !deadStatuses.includes(row.status));

  return (
    <div className="flex min-h-dvh">
      <AdminSidebar
        sections={sections}
        cv={cvSection(cvs.length)}
        candidatures={candidatureSections(
          annonces.length,
          candidatureStore().list().length,
        )}
      />
      <div
        {...{ [saveBarHost]: "" }}
        className="flex min-w-0 flex-1 flex-col text-sm"
      >
        {children}
        <SaveBarSlot />
      </div>
      <AdminTabBar sections={sections} />
      <UnsavedChangesGuard />
      <GenerationWatcher />
      <CommandPalette items={paletteItems(corpus, cvs)} />
      {/* It reads the address (`?supprime=`): rendered on the client only. */}
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </div>
  );
}
