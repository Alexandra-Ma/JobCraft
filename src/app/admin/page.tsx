import { logout } from "@/admin/actions";
import { requireSession } from "@/admin/session";

/** Les pages d'édition du Corpus, ajoutées une à une par les tickets suivants. */
const sections = [
  "Profil et Contact",
  "Expériences",
  "Compétences",
  "Formation",
  "Projets",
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
          {sections.map((section) => (
            <li
              key={section}
              className="flex items-center justify-between px-4 py-3"
            >
              <span>{section}</span>
              <span className="text-sm text-muted">à venir</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
