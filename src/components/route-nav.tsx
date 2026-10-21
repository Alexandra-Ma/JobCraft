"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { RouteInfo } from "@/lib/routes";

function RouteLabel({ route, active }: { route: RouteInfo; active: boolean }) {
  return (
    <>
      <span
        className={`rounded-md px-1.5 py-[3px] font-mono text-[10px] font-medium ${
          active ? "bg-white text-brand" : "bg-neutral text-badge-ink"
        }`}
      >
        {route.method}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-mono text-[13px] font-medium">{route.path}</span>
        <span
          className={`text-xs ${active ? "text-brand-faint" : "text-muted"}`}
        >
          {route.summary}
        </span>
      </span>
    </>
  );
}

/**
 * Liste des Routes : colonne fixe sur grand écran, menu déroulant sous l'en-tête
 * sur petit écran.
 */
export function RouteNav({
  routes,
  selected,
  onSelect,
}: {
  routes: RouteInfo[];
  selected: string;
  onSelect: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = routes.find((route) => route.path === selected);
  const toggle = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Menu ouvert : le focus va à la Route courante ; Échap le referme et rend le focus au bouton.
  useEffect(() => {
    if (!open) return;
    const active =
      list.current?.querySelector<HTMLButtonElement>("[aria-current]") ??
      list.current?.querySelector<HTMLButtonElement>("button");
    active?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <nav
      aria-label="Routes"
      className="vt-routes relative flex flex-col gap-1 md:w-[260px] md:shrink-0 print:hidden"
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls="routes-list"
        onClick={() => setOpen(!open)}
        className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl bg-surface px-3.5 text-left shadow-[0_0_0_1px_var(--line)] md:hidden"
      >
        {open || !current ? (
          <span className="flex-1 font-semibold">
            Routes{" "}
            <span className="font-mono text-xs text-muted">
              {routes.length}
            </span>
          </span>
        ) : (
          <span className="flex flex-1 items-center gap-3">
            <RouteLabel route={current} active={false} />
          </span>
        )}
        <span className="sr-only">
          {open ? "Fermer la liste des Routes" : "Ouvrir la liste des Routes"}
        </span>
        {open ? (
          <ChevronUp aria-hidden="true" size={18} />
        ) : (
          <ChevronDown aria-hidden="true" size={18} />
        )}
      </button>

      <ul
        ref={list}
        id="routes-list"
        className={`m-0 list-none flex-col gap-1 p-0 max-md:absolute max-md:inset-x-0 max-md:top-full max-md:z-10 max-md:mt-2 max-md:rounded-2xl max-md:bg-surface max-md:p-2 max-md:shadow-[0_12px_32px_rgba(11,27,51,0.18),0_0_0_1px_var(--line)] ${
          open ? "flex" : "hidden md:flex"
        }`}
      >
        {routes.map((route) => {
          const active = route.path === selected;
          return (
            <li key={route.path}>
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  onSelect(route.path);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left ${
                  active ? "bg-brand text-white" : "text-ink hover:bg-neutral"
                }`}
              >
                <RouteLabel route={route} active={active} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
