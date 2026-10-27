import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Backoffice — Alexandra Masvidal",
  robots: { index: false, follow: false },
};

/** L'espace privé où Alexandra modifie son Corpus : ses pages lisent la session, donc la requête. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-10 sm:px-10">
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        {children}
      </Suspense>
    </div>
  );
}
