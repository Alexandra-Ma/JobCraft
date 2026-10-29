import { requireSession } from "@/admin/session";
import { ContactForm } from "@/components/admin/contact-form";
import { ProfileForm } from "@/components/admin/profile-form";
import { corpusStore } from "@/corpus/store";

export default async function ProfilEtContact() {
  await requireSession();
  const { profile, contact } = corpusStore().readComplete();

  return (
    <main className="space-y-10">
      <h1 className="text-3xl font-bold">Profil et Contact</h1>
      <ProfileForm initial={profile} />
      <ContactForm initial={contact} />
    </main>
  );
}
