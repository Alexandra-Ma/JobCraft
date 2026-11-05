"use client";

import { LoaderCircle, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  launchSearchAction,
  searchProgressAction,
} from "@/admin/search-launch-actions";
import type { JournalEntry } from "@/corpus/search-run-store";
import { showToast } from "./toaster";

/** How often the page asks whether the Recherche is over. */
const pollMs = 5000;

/** What a Recherche that ended did, in a toast. */
function tell(latest: JournalEntry | undefined) {
  if (!latest) return;
  if (latest.state === "interrupted") {
    showToast("error", "La Recherche a été interrompue.");
  } else if (latest.errors.length > 0) {
    showToast(
      "error",
      `La Recherche a échoué. ${latest.errors.map(({ plateforme, error }) => `${plateforme} : ${error}`).join(" ")}`,
    );
  } else if (latest.plateformes.length === 0) {
    showToast("success", "Aucun Profil de recherche actif.");
  } else if (latest.created === 0) {
    showToast("success", "Recherche terminée : aucune Annonce créée.");
  } else {
    showToast(
      "success",
      latest.created === 1
        ? "Recherche terminée : 1 Annonce créée."
        : `Recherche terminée : ${latest.created} Annonces créées.`,
    );
  }
}

/**
 * « Lancer une recherche »: a Recherche « manuelle » on every active Profil de
 * recherche, followed until its end, then told by a toast (ADR 0011).
 */
export function LaunchSearchButton({ running: initial }: { running: boolean }) {
  const router = useRouter();
  const [running, setRunning] = useState(initial);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(async () => {
      const progress = await searchProgressAction();
      if (progress.running) return;
      window.clearInterval(timer);
      setRunning(false);
      router.refresh();
      tell(progress.latest);
    }, pollMs);
    return () => window.clearInterval(timer);
  }, [running, router]);

  const busy = running || pending;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        startTransition(async () => {
          const answer = await launchSearchAction();
          if (answer.started) {
            setRunning(true);
            router.refresh();
          } else {
            showToast("error", answer.message);
            setRunning(true);
          }
        })
      }
      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)] disabled:cursor-wait disabled:text-muted disabled:hover:shadow-[0_0_0_1px_var(--line)]"
    >
      {busy ? (
        <LoaderCircle
          aria-hidden="true"
          size={16}
          strokeWidth={2}
          className="motion-safe:animate-spin"
        />
      ) : (
        <Search aria-hidden="true" size={16} strokeWidth={2} />
      )}
      {busy ? "Recherche en cours…" : "Lancer une recherche"}
    </button>
  );
}
