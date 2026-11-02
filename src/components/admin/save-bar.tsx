// No "use client": the server layouts place the slot, the form fills it.

/** Where a page puts the save bar: at the bottom of its column, below everything. */
export const saveBarHost = "data-save-bar-host";
export const saveBarSlot = "data-save-bar-slot";
/** A bar fixed to the bottom of the screen (the tab bar), that pop-ups keep clear of. */
export const bottomBar = "data-bottom-bar";

/**
 * The column's save bar slot: it sticks to the bottom of the screen while the column
 * scrolls, and takes its own room at the end, so the bar never hides the last lines.
 */
export function SaveBarSlot() {
  return (
    <div
      {...{ [saveBarSlot]: "" }}
      className="sticky bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-[5] mt-auto pt-4 empty:hidden md:bottom-4"
    />
  );
}
