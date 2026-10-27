import Link from "next/link";
import { logout } from "@/admin/actions";
import { requireSession } from "@/admin/session";

/** Les pages d'édition du Corpus ; celles sans adresse arrivent avec les tickets suivants. */
const sections: { label: string; href?: string }[] = [
  { label: "Profil et Contact", href: "/admin/profil-et-contact" },
  { label: "Expériences", href: "/admin/experiences" },
  { label: "Compétences", href: "/admin/competences" },
  { label: "Formation", href: "/admin/formation" },
  { label: "Projets" },
];

export default async function AdminHome() {
  await requireSession();

  return (
    <main className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Backoffice</h1>
        <form action={logout}>
          <button
            type="submit"
            className="min-h-11 rounded-full bg-surface px-5 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
          >
            Se déconnecter
          </button>
        </form>
      </div>
      <section aria-labelledby="corpus">
        <h2 id="corpus" className="mb-3 text-xl font-semibold">
          Le Corpus
        </h2>
        <ul className="divide-y divide-line-soft rounded-xl bg-surface shadow-[0_0_0_1px_var(--line)]">
          {sections.map(({ label, href }) => (
            <li
              key={label}
              className="flex min-h-11 items-center justify-between px-4 py-3"
            >
              {href ? (
                <Link href={href} className="font-medium text-brand">
                  {label}
                </Link>
              ) : (
                <>
                  <span>{label}</span>
                  <span className="text-sm text-muted">à venir</span>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
