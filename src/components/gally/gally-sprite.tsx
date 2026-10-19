import type { CSSProperties } from "react";

export type GallyState =
  | "endormie"
  | "chargement"
  | "veille"
  | "reflechit"
  | "repond"
  | "refus"
  | "perplexe";

/**
 * La planche `public/gally/gally.png` : une ligne par état, des cases de 54 px.
 * `frames` images par ligne, chacune affichée `ms` millisecondes.
 */
const sheet: Record<GallyState, { row: number; frames: number; ms: number }> = {
  endormie: { row: 0, frames: 4, ms: 420 },
  chargement: { row: 1, frames: 5, ms: 140 },
  veille: { row: 2, frames: 4, ms: 480 },
  reflechit: { row: 3, frames: 4, ms: 260 },
  repond: { row: 4, frames: 4, ms: 170 },
  refus: { row: 5, frames: 4, ms: 240 },
  perplexe: { row: 6, frames: 2, ms: 650 },
};

/** Gally, agrandie ×2 (un multiple entier, pour garder les pixels nets). */
export function GallySprite({ state }: { state: GallyState }) {
  const { row, frames, ms } = sheet[state];
  return (
    <span aria-hidden="true" className="relative block size-[108px]">
      <span
        className="gally-sprite"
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
