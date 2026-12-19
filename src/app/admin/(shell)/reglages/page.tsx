import { requireSession } from "@/admin/session";
import {
  saveLetterSettingsAction,
  saveSettingsAction,
} from "@/admin/settings-actions";
import { pagePadding } from "@/components/admin/frame";
import {
  LetterSettingsForm,
  SettingsForm,
} from "@/components/admin/settings-form";
import { settingsStore } from "@/corpus/settings-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** The Réglages of the Backoffice: the follow-up threshold, and what holds for every letter. */
export default async function Reglages() {
  await requireSession();
  const { relanceThreshold, writingInstructions, modelLetter1, modelLetter2 } =
    settingsStore().read();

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
      <section aria-labelledby="letters" className="space-y-4">
        <div className="space-y-1">
          <h2 id="letters" className="text-lg font-semibold">
            Lettres
          </h2>
          <p className="text-muted">
            Ce qui vaut pour toutes vos Lettres de motivation et tous vos
            Messages d'accompagnement. Ce qui ne concerne qu'une Candidature
            s'écrit dans ses Précisions.
          </p>
        </div>
        <LetterSettingsForm
          action={saveLetterSettingsAction}
          initial={{ writingInstructions, modelLetter1, modelLetter2 }}
        />
      </section>
    </main>
  );
}
