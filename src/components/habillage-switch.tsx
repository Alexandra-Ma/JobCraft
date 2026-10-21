"use client";

import { Braces, Paintbrush } from "lucide-react";
import { useState } from "react";
import { track } from "@/lib/analytics";
import type { Habillage } from "@/lib/habillage";
import { chooseHabillage, useHabillage } from "@/lib/use-habillage";

const options: { value: Habillage; label: string; Icon: typeof Braces }[] = [
  { value: "portfolio", label: "Portfolio", Icon: Paintbrush },
  { value: "api", label: "API", Icon: Braces },
];

/** Sélecteur d'Habillage de l'en-tête ; sans choix enregistré, c'est le Portfolio qui est affiché. */
export function HabillageSwitch() {
  const value = useHabillage() ?? "portfolio";
  // Annoncé seulement après un choix, pas au chargement de la page.
  const [announce, setAnnounce] = useState("");

  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="sr-only">Habillage</legend>
      <div className="inline-flex gap-1 rounded-full bg-neutral p-1">
        {options.map(({ value: habillage, label, Icon }) => {
          const active = habillage === value;
          return (
            <button
              key={habillage}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (active) return;
                chooseHabillage(habillage);
                setAnnounce(`Habillage ${label} activé`);
                track("Habillage choisi", { habillage, origine: "switch" });
              }}
              className={`inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-full px-2.5 text-sm sm:px-4 ${
                active
                  ? "bg-switch-active font-semibold text-switch-active-ink shadow-[0_1px_2px_rgba(11,27,51,0.12)]"
                  : "font-medium text-muted hover:text-ink"
              }`}
            >
              <Icon aria-hidden="true" size={16} strokeWidth={1.8} />
              <span className="max-sm:sr-only">{label}</span>
            </button>
          );
        })}
      </div>
      <output className="sr-only">{announce}</output>
    </fieldset>
  );
}
