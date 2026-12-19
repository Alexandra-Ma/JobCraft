"use client";

import type { DeleteState } from "@/admin/collection-actions";
import { ActionMenu } from "./action-menu";
import { DeleteForm } from "./delete-form";

/**
 * « ⋯ » on the page of a Candidature: its rare actions. Deleting it is confirmed in
 * the same dialog as elsewhere.
 */
export function CandidatureMenu({
  deleteAction,
  consequence,
}: {
  deleteAction: () => Promise<DeleteState>;
  /** What deleting it means, said before confirming. */
  consequence: string;
}) {
  return (
    <DeleteForm
      action={deleteAction}
      name="cette Candidature"
      usages={[]}
      consequence={consequence}
      trigger={(ask) => (
        <ActionMenu
          label="Autres actions"
          actions={[
            { label: "Supprimer la Candidature…", danger: true, run: ask },
          ]}
        />
      )}
    />
  );
}
