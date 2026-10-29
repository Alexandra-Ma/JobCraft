import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Backoffice — Alexandra Masvidal",
  robots: { index: false, follow: false },
};

/** L'espace privé où Alexandra modifie son Corpus : ses pages lisent la session, donc la requête. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<p className="p-10 text-muted">Chargement…</p>}>
      {children}
    </Suspense>
  );
}
