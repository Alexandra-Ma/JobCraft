import { requireSession } from "@/admin/session";
import { saveSettingsAction } from "@/admin/settings-actions";
import { pagePadding } from "@/components/admin/frame";
import { SettingsForm } from "@/components/admin/settings-form";
import { settingsStore } from "@/corpus/settings-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** The Réglages of the Backoffice (ticket 09): the follow-up threshold, for now. */
export default async function Reglages() {
  await requireSession();
  const { relanceThreshold } = settingsStore().read();

  return (
    <main className={`max-w-3xl space-y-8 ${pagePadding}`}>
      <h1 className="text-3xl font-bold">Réglages</h1>
      <section aria-labelledby="relances" className="space-y-4">
        <h2 id="relances" className="text-lg font-semibold">
          Relances
        </h2>
        <SettingsForm
          action={saveSettingsAction}
          initial={{ relanceThreshold: String(relanceThreshold) }}
        />
      </section>
    </main>
  );
}
