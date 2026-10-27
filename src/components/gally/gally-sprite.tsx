import type { CSSProperties } from "react";

export type GallyState =
  | "endormie"
  | "reveil"
  | "chargement"
  | "veille"
  | "reflechit"
  | "repond"
  | "refus"
  | "perplexe";

/**
 * La planche `public/gally/gally.webp`, générée par `design/gally/build_sheet.py` :
 * une ligne par animation, des cases affichées à 108 px. `frames` images par ligne,
 * chacune affichée `ms` millisecondes ; `once` : jouée une fois.
 * Les états qui n'ont pas encore leurs sprites reprennent la veille.
 */
const veille = { row: 2, frames: 6, ms: 240 };
const sheet: Record<
  GallyState,
  { row: number; frames: number; ms: number; once?: true }
> = {
  endormie: { row: 0, frames: 6, ms: 420 },
  reveil: { row: 1, frames: 16, ms: 110, once: true },
  veille,
  chargement: veille,
  reflechit: veille,
  repond: veille,
  refus: veille,
  perplexe: veille,
};

/** Gally, affichée en cases de 108 px. `onDone` : un état joué une fois est fini. */
export function GallySprite({
  state,
  onDone,
}: {
  state: GallyState;
  onDone?: () => void;
}) {
  const { row, frames, ms, once } = sheet[state];
  return (
    <span aria-hidden="true" className="relative block size-[108px]">
      <span
        key={state}
        className={`gally-sprite ${once ? "gally-once" : ""}`}
        onAnimationEnd={once ? onDone : undefined}
        style={
          {
            "--row": row,
            "--frames": frames,
            "--frame-ms": `${ms}ms`,
          } as CSSProperties
        }
      />
      {state === "endormie" ? (
        <span className="gally-glyph gally-z">z</span>
      ) : null}
      {state === "perplexe" ? (
        <span className="gally-glyph gally-question">?</span>
      ) : null}
    </span>
  );
}
