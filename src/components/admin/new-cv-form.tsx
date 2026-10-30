"use client";

import { useState } from "react";
import type { Plateforme } from "@/generator/plateforme";
import { AnnonceForm } from "./annonce-form";
import { CibleForm } from "./cible-form";

const sources = [
  { source: "annonce", label: "Une Annonce" },
  { source: "cible", label: "Une Cible" },
] as const;

/**
 * A new CV is written for an Annonce (an offer, pasted or by its link) or for a Cible
 * (a job aimed at, without an offer). `unavailable`: why no generation is possible.
 */
export function NewCvForm({
  plateformes,
  unavailable,
}: {
  plateformes: Pick<Plateforme, "name" | "domains">[];
  unavailable?: string;
}) {
  const [source, setSource] = useState<"annonce" | "cible">("annonce");
  return (
    <div className="space-y-6">
      <fieldset className="m-0 inline-flex rounded-lg border-0 bg-neutral p-1">
        <legend className="sr-only">Écrire le CV pour</legend>
        {sources.map((choice) => (
          <button
            key={choice.source}
            type="button"
            aria-pressed={source === choice.source}
            onClick={() => setSource(choice.source)}
            className="min-h-9 rounded-md px-3 font-medium text-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-[0_1px_2px_rgba(11,27,51,0.12)]"
          >
            {choice.label}
          </button>
        ))}
      </fieldset>
      {source === "annonce" ? (
        <AnnonceForm plateformes={plateformes} unavailable={unavailable} />
      ) : (
        <CibleForm unavailable={unavailable} />
      )}
    </div>
  );
}
