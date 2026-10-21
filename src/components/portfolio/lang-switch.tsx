"use client";

import type { Lang } from "@/assistant/router";

const options: { value: Lang; short: string; label: string }[] = [
  { value: "fr", short: "FR", label: "Français" },
  { value: "en", short: "EN", label: "English" },
];

/** Sélecteur de langue du Portfolio : il pilote le paramètre `lang` des Routes. */
export function LangSwitch({
  value,
  onChange,
}: {
  value: Lang;
  onChange: (lang: Lang) => void;
}) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="sr-only">Langue</legend>
      <div className="inline-flex rounded-full bg-neutral p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
        {options.map(({ value: lang, short, label }) => {
          const active = lang === value;
          return (
            <button
              key={lang}
              type="button"
              lang={lang}
              aria-pressed={active}
              onClick={() => onChange(lang)}
              className={`min-h-11 w-11 cursor-pointer rounded-full border-0 font-mono text-[13px] ${
                active
                  ? "bg-(--portfolio-thumb) font-semibold text-ink shadow-[0_0_0_1px_var(--line)]"
                  : "bg-transparent font-medium text-muted hover:text-ink"
              }`}
            >
              {/* Le nom accessible contient le texte visible (WCAG 2.5.3). */}
              {short}
              <span className="sr-only"> ({label})</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
