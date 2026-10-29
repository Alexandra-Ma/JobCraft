import { requireSession } from "@/admin/session";

/** On large screens, the space next to the list until an element is chosen. */
export default async function Formation() {
  await requireSession();

  return (
    <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">
      Choisissez une Formation dans la liste, ou ajoutez-en une.
    </p>
  );
}
