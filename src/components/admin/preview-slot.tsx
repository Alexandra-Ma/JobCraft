// No "use client": the CV page places the slot, the review's preview fills it.

/** The review page of a CV: two columns on a wide screen. */
export const cvPageAttribute = "data-cv-page";
export const previewSlotAttribute = "data-preview-slot";

/**
 * The right column of the review, kept for the preview alone: it stays at the top of
 * the screen while the left column (Annonce, fields, report) scrolls, short enough to
 * clear the save bar, scrolling within if longer. Wide screens only;
 * below, the preview follows the fields.
 */
export function PreviewSlot() {
  return (
    <div
      {...{ [previewSlotAttribute]: "" }}
      className="hidden min-w-0 xl:sticky xl:top-4 xl:block xl:max-h-[calc(100dvh-8.5rem)] xl:self-start xl:overflow-y-auto"
    />
  );
}
