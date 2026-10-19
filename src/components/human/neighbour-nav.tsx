"use client";

import { useEffect, useRef } from "react";
import type { Neighbour } from "@/api/neighbours";

/**
 * Après « Précédent » / « Suivant », remonte en haut de l'élément affiché
 * et donne le focus à son titre (visiteurs au clavier et aux lecteurs d'écran).
 */
export function useNeighbourNavigation(
  itemId: string,
  onOpen: (id: string) => void,
) {
  const article = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const movedFromNav = useRef(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: on réagit au changement d'élément affiché
  useEffect(() => {
    if (!movedFromNav.current) return;
    movedFromNav.current = false;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    article.current?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
    heading.current?.focus({ preventScroll: true });
  }, [itemId]);

  const openNeighbour = (id: string) => {
    movedFromNav.current = true;
    onOpen(id);
  };

  return { article, heading, openNeighbour };
}

export function NeighbourNav({
  label,
  previous,
  next,
  onOpen,
}: {
  label: string;
  previous: Neighbour;
  next: Neighbour;
  onOpen: (id: string) => void;
}) {
  if (!previous && !next) return null;
  return (
    <nav
      aria-label={label}
      // Deux colonnes égales dès que la largeur le permet : les intitulés passent à la ligne.
      className="grid gap-4 border-t border-line-soft pt-6 sm:grid-cols-2 sm:gap-8 print:hidden"
    >
      {previous ? (
        <button
          type="button"
          onClick={() => onOpen(previous.id)}
          className="flex min-w-0 cursor-pointer flex-col items-start text-left hover:text-accent"
        >
          <span className="text-sm text-muted">← Précédent</span>
          <span className="font-semibold text-balance break-words">
            {previous.title}
          </span>
        </button>
      ) : null}
      {next ? (
        <button
          type="button"
          onClick={() => onOpen(next.id)}
          className="flex min-w-0 cursor-pointer flex-col items-end text-right hover:text-accent sm:col-start-2"
        >
          <span className="text-sm text-muted">Suivant →</span>
          <span className="font-semibold text-balance break-words">
            {next.title}
          </span>
        </button>
      ) : null}
    </nav>
  );
}
