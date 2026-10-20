"use client";

import { createContext, type ReactNode, useContext } from "react";
import { type FactId, factAnchor } from "@/assistant/highlight";

/** Les Faits que Gally met en avant dans le Rendu Humain courant. */
export const HighlightContext = createContext<ReadonlySet<FactId>>(new Set());

/**
 * Un Fait du Rendu Humain : il porte une ancre, et une marque visible
 * (autrement que par la couleur) quand Gally le met en avant.
 */
export function Fait({
  id,
  as: Tag = "div",
  className = "",
  children,
}: {
  id: FactId;
  as?: "div" | "li" | "p";
  className?: string;
  children: ReactNode;
}) {
  const highlighted = useContext(HighlightContext).has(id);
  return (
    <Tag
      id={factAnchor(id)}
      data-fait={id}
      data-surligne={highlighted || undefined}
      tabIndex={highlighted ? -1 : undefined}
      className={`${className} ${highlighted ? "fait-surligne" : ""}`}
    >
      {highlighted ? (
        <span className="sr-only">Fait mis en avant par Gally : </span>
      ) : null}
      {children}
    </Tag>
  );
}
