import Link from "next/link";
import { annoncesPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** On large screens, the space next to the list until a Candidature is chosen. */
export default async function Candidatures() {
  await requireSession();

  return (
    <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">
      Choisissez une Candidature dans la liste. Une Candidature naît d'une{" "}
      <Link href={annoncesPath}>Annonce</Link> : depuis sa page, « Créer la
      Candidature ».
    </p>
  );
}
