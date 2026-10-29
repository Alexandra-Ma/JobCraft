import { requireSession } from "@/admin/session";
import { pagePadding } from "@/components/admin/frame";
import { ProfileContactForm } from "@/components/admin/profile-contact-form";
import { corpusStore } from "@/corpus/store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

export default async function ProfilEtContact() {
  await requireSession();
  const { profile, contact } = corpusStore().readComplete();

  return (
    <main className={`max-w-5xl space-y-10 ${pagePadding}`}>
      <h1 className="text-3xl font-bold">Profil et Contact</h1>
      <ProfileContactForm initial={{ profile, contact }} />
    </main>
  );
}
