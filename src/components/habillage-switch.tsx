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

  const index = options.findIndex((option) => option.value === value);

  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="sr-only">Habillage</legend>
      <div className="relative inline-flex rounded-full bg-neutral p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
        {/* L'indicateur glisse sous l'Habillage actif. */}
        <span
          aria-hidden="true"
          className="absolute top-0.5 bottom-0.5 left-0.5 w-11 rounded-full bg-(--portfolio-thumb) shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-1)] transition-transform duration-(--portfolio-dur-switch) ease-(--portfolio-ease) sm:w-32 motion-reduce:transition-none"
          style={{ transform: `translateX(${index * 100}%)` }}
        />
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
              className={`relative inline-flex min-h-11 w-11 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-transparent text-sm sm:w-32 ${
                active
                  ? "font-bold text-ink"
                  : "font-medium text-muted hover:text-ink"
              }`}
            >
              <Icon
                aria-hidden="true"
                size={18}
                strokeWidth={1.8}
                className={active ? "text-accent" : undefined}
              />
              <span className="max-sm:sr-only">{label}</span>
            </button>
          );
        })}
      </div>
      <output className="sr-only">{announce}</output>
    </fieldset>
  );
}
