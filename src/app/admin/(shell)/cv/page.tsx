import { requireSession } from "@/admin/session";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** On large screens, the space next to the list until a CV is chosen. */
export default async function Cvs() {
  await requireSession();

  return (
    <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">
      Choisissez un CV dans la liste, ou générez-en un nouveau.
    </p>
  );
}
