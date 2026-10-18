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
      className="flex flex-wrap justify-between gap-4 border-t border-line-soft pt-6 print:hidden"
    >
      {previous ? (
        <button
          type="button"
          onClick={() => onOpen(previous.id)}
          className="flex cursor-pointer flex-col text-left hover:text-accent"
        >
          <span className="text-sm text-muted">← Précédent</span>
          <span className="font-semibold">{previous.title}</span>
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button
          type="button"
          onClick={() => onOpen(next.id)}
          className="flex cursor-pointer flex-col text-right hover:text-accent"
        >
          <span className="text-sm text-muted">Suivant →</span>
          <span className="font-semibold">{next.title}</span>
        </button>
      ) : null}
    </nav>
  );
}
