import { requireSession } from "@/admin/session";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** On large screens, the space next to the list until a category is chosen. */
export default async function Categories() {
  await requireSession();

  return (
    <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">
      Choisissez une Catégorie dans la liste, ou ajoutez-en une.
    </p>
  );
}
