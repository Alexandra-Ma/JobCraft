"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { applyTheme, readStoredTheme, type Theme } from "@/lib/theme";

const systemDark = "(prefers-color-scheme: dark)";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    setTheme(
      document.documentElement.dataset.theme === "dark" ? "dark" : "light",
    );

    // Sans choix mémorisé, on suit les changements de thème du système.
    const media = matchMedia(systemDark);
    const follow = (event: MediaQueryListEvent) => {
      if (readStoredTheme()) return;
      const next = event.matches ? "dark" : "light";
      applyTheme(next, false);
      setTheme(next);
    };
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, []);

  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      aria-label={
        next === "dark" ? "Passer au thème sombre" : "Passer au thème clair"
      }
      onClick={() => {
        applyTheme(next, true);
        setTheme(next);
      }}
      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface text-ink shadow-[0_0_0_1px_var(--line)]"
    >
      {theme === "dark" ? (
        <Sun aria-hidden="true" size={18} strokeWidth={1.8} />
      ) : (
        <Moon aria-hidden="true" size={18} strokeWidth={1.8} />
      )}
    </button>
  );
}
