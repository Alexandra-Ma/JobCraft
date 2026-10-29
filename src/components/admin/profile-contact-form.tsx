"use client";

import { saveProfileAndContact } from "@/admin/profile-contact-actions";
import type { Corpus } from "@/corpus/schema";
import { ContactFields } from "./contact-form";
import { EntryForm } from "./entry-form";
import { ProfileFields } from "./profile-form";

/** The Profile and the Contact, in one form: one bar, one save for both. */
export function ProfileContactForm({
  initial,
}: {
  initial: Pick<Corpus, "profile" | "contact">;
}) {
  return (
    <EntryForm
      action={saveProfileAndContact}
      initial={initial}
      label="Profil et Contact"
      fields={(values, errors) => (
        <>
          <section aria-labelledby="profil" className="space-y-6">
            <h2 id="profil" className="text-2xl font-semibold">
              Profil
            </h2>
            <ProfileFields values={values} errors={errors} />
          </section>
          <section aria-labelledby="contact" className="space-y-6 pt-4">
            <h2 id="contact" className="text-2xl font-semibold">
              Contact
            </h2>
            <ContactFields values={values} errors={errors} />
          </section>
        </>
      )}
    />
  );
}
