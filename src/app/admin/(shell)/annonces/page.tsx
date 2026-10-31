import { requireSession } from "@/admin/session";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** On large screens, the space next to the list until an Annonce is chosen. */
export default async function Annonces() {
  await requireSession();

  return (
    <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">
      Choisissez une Annonce dans la liste, ou ajoutez celle que vous venez de
      repérer.
    </p>
  );
}
