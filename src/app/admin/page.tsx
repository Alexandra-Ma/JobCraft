import { Download } from "lucide-react";
import Link from "next/link";
import { logout } from "@/admin/actions";
import { requireSession } from "@/admin/session";

/** Les pages d'édition du Corpus. */
const sections: { label: string; href: string }[] = [
  { label: "Profil et Contact", href: "/admin/profil-et-contact" },
  { label: "Expériences", href: "/admin/experiences" },
  { label: "Compétences", href: "/admin/competences" },
  { label: "Formation", href: "/admin/formation" },
  { label: "Projets", href: "/admin/projets" },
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
              <Link href={href} className="font-medium text-brand">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="sauvegarde" className="space-y-3">
        <h2 id="sauvegarde" className="text-xl font-semibold">
          Sauvegarde
        </h2>
        <p className="text-muted">
          Le Corpus complet, public et privé, dans un fichier JSON. Les images
          n'y sont pas : elles sont dans les sauvegardes quotidiennes.
        </p>
        {/* A plain link: the route answers with a file, not a page. */}
        <a
          href="/admin/export"
          download
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
        >
          <Download aria-hidden="true" size={16} strokeWidth={1.8} />
          Exporter le Corpus (JSON)
        </a>
      </section>
    </main>
  );
}
