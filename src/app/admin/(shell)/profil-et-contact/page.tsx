import { requireSession } from "@/admin/session";
import { ContactForm } from "@/components/admin/contact-form";
import { pagePadding } from "@/components/admin/frame";
import { ProfileForm } from "@/components/admin/profile-form";
import { corpusStore } from "@/corpus/store";

export default async function ProfilEtContact() {
  await requireSession();
  const { profile, contact } = corpusStore().readComplete();

  return (
    <main className={`max-w-5xl space-y-10 ${pagePadding}`}>
      <h1 className="text-3xl font-bold">Profil et Contact</h1>
      <ProfileForm initial={profile} />
      <ContactForm initial={contact} />
    </main>
  );
}
