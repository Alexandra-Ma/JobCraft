import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { requireSession } from "@/admin/session";
import { ContactForm } from "@/components/admin/contact-form";
import { ProfileForm } from "@/components/admin/profile-form";
import { corpusStore } from "@/corpus/store";

export default async function ProfilEtContact() {
  await requireSession();
  const { profile, contact } = corpusStore().readComplete();

  return (
    <main className="space-y-10">
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted no-underline hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.8} />
        Backoffice
      </Link>
      <h1 className="text-3xl font-bold">Profil et Contact</h1>
      <ProfileForm initial={profile} />
      <ContactForm initial={contact} />
    </main>
  );
}
