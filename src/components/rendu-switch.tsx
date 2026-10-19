"use client";

export const rendus = ["JSON", "YAML", "Humain"] as const;
export type Rendu = (typeof rendus)[number];

/** Sélecteur de Rendu, limité aux Rendus que la Route propose ; absent s'il n'y a pas de choix. */
export function RenduSwitch({
  value,
  options = rendus,
  onChange,
}: {
  value: Rendu;
  options?: readonly Rendu[];
  onChange: (rendu: Rendu) => void;
}) {
  if (options.length < 2) return null;
  return (
    <fieldset className="m-0 flex items-center gap-2.5 border-0 p-0">
      {/* Une légende flottante devient un élément flex comme les autres. */}
      <legend className="float-left text-sm font-medium text-muted">
        Rendu
      </legend>
      <div className="inline-flex gap-1 rounded-full bg-neutral p-1">
        {options.map((rendu) => {
          const active = rendu === value;
          return (
            <button
              key={rendu}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(rendu)}
              className={`min-h-9 cursor-pointer rounded-full px-4 text-sm ${
                active
                  ? "bg-switch-active font-semibold text-switch-active-ink shadow-[0_1px_2px_rgba(11,27,51,0.12)]"
                  : "font-medium text-muted hover:text-ink"
              }`}
            >
              {rendu}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
