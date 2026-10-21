"use client";

import { Braces, Paintbrush } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { type Habillage, parseHabillage } from "@/lib/habillage";
import { chooseHabillage, useHabillage } from "@/lib/use-habillage";

const options: { value: Habillage; label: string; Icon: typeof Braces }[] = [
  { value: "portfolio", label: "Portfolio", Icon: Paintbrush },
  { value: "api", label: "API", Icon: Braces },
];

/** Sélecteur d'Habillage de l'en-tête ; sans choix enregistré, c'est le Portfolio qui est affiché. */
export function HabillageSwitch() {
  const chosen = useHabillage();
  const value = chosen ?? "portfolio";
  // Tout changement d'Habillage est annoncé, ici ou sur l'écran de choix, mais pas le chargement.
  const [announce, setAnnounce] = useState("");
  const previous = useRef<Habillage | null>(null);
  useEffect(() => {
    previous.current = parseHabillage(
      document.documentElement.dataset.habillage,
    );
  }, []);
  useEffect(() => {
    // `null` est la valeur du rendu serveur, avant l'hydratation.
    if (chosen === null) return;
    const before = previous.current;
    previous.current = chosen;
    if (before === chosen) return;
    const label = options.find((option) => option.value === chosen)?.label;
    setAnnounce(`Habillage ${label} activé`);
  }, [chosen]);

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
