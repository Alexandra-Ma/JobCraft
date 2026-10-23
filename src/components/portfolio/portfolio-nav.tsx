"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { Lang } from "@/api/lang";
import { activeMenuPath, portfolioMenu } from "@/lib/portfolio-menu";
import { useHeaderHeight } from "@/lib/site-header";

/**
 * Menu du Portfolio : des boutons arrondis en français, sans méthode ni chemin.
 * Il flotte sous la bannière, puis se colle sous l'en-tête en verre dépoli au défilement.
 */
export function PortfolioNav({
  route,
  lang,
  onSelect,
}: {
  route: string;
  lang: Lang;
  onSelect: (path: string) => void;
}) {
  const top = useHeaderHeight();
  const active = activeMenuPath(route);
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number }>();

  // L'indicateur glisse sous l'entrée active ; sur téléphone, celle-ci vient à l'écran.
  // biome-ignore lint/correctness/useExhaustiveDependencies: l'entrée active et la langue changent les mesures
  useLayoutEffect(() => {
    const scroller = list.current;
    // L'entrée de liste, positionnée par rapport à la liste (le bouton l'est par rapport à elle).
    const current =
      scroller?.querySelector<HTMLElement>("[aria-current]")?.parentElement;
    if (!scroller || !current) {
      setIndicator(undefined);
      return;
    }
    const measure = () =>
      setIndicator({ left: current.offsetLeft, width: current.offsetWidth });
    measure();
    const hidden =
      current.offsetLeft < scroller.scrollLeft ||
      current.offsetLeft + current.offsetWidth >
        scroller.scrollLeft + scroller.clientWidth;
    if (hidden) scroller.scrollLeft = current.offsetLeft - 16;
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [active, lang]);

  /** Bannière repliée, la nouvelle page commence en haut, juste sous l'en-tête et le menu collés. */
  function select(path: string) {
    onSelect(path);
    const preview = document.getElementById("apercu");
    if (
      document.documentElement.dataset.banniere !== "repliee" ||
      !preview ||
      !nav.current
    )
      return;
    const contentTop =
      preview.getBoundingClientRect().top -
      nav.current.getBoundingClientRect().bottom;
    // Le bas de la bannière, glissé sous le menu, doit passer sous l'en-tête : elle reste repliée.
    const bannerBottom =
      (document.querySelector(".vt-banniere")?.getBoundingClientRect().bottom ??
        0) - top;
    window.scrollTo({
      top: window.scrollY + Math.max(contentTop, bannerBottom),
      behavior: "instant",
    });
  }

  return (
    <nav
      ref={nav}
      aria-label="Sections"
      style={{ top }}
      className="portfolio-nav sticky z-20 mt-2 flex justify-center px-0 py-2 sm:-mt-[30px] sm:px-6 print:hidden"
    >
      <ul
        ref={list}
        lang={lang}
        className="portfolio-nav-list relative m-0 flex max-w-full list-none gap-2 overflow-x-auto px-4 py-2 sm:gap-1 sm:rounded-full sm:bg-surface sm:p-1.5 sm:shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-2)]"
      >
        {indicator ? (
          <li
            aria-hidden="true"
            className="pointer-events-none absolute top-2 bottom-2 rounded-full bg-(--portfolio-accent-fill) transition-[left,width] duration-(--portfolio-dur-switch) ease-(--portfolio-ease) sm:top-1.5 sm:bottom-1.5 motion-reduce:transition-none"
            style={{ left: indicator.left, width: indicator.width }}
          />
        ) : null}
        {portfolioMenu.map((entry) => {
          const current = entry.path === active;
          return (
            <li key={entry.path} className="relative flex-none">
              <button
                type="button"
                aria-current={current ? "page" : undefined}
                onClick={() => select(entry.path)}
                className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border-0 px-4 text-[15px] whitespace-nowrap transition-colors sm:px-5 ${
                  current
                    ? "bg-transparent font-bold text-(--portfolio-on-accent)"
                    : "bg-surface font-medium text-body shadow-[inset_0_0_0_1px_var(--line)] hover:bg-(--portfolio-hover) sm:bg-transparent sm:shadow-none"
                }`}
              >
                {entry.label[lang]}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
