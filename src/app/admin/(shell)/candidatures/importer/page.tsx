import { Download } from "lucide-react";
import { importCandidaturesAction } from "@/admin/candidature-import-actions";
import { importCandidaturesPath, newCandidaturePath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { EntryHeader } from "@/components/admin/collection-list";
import { pagePadding } from "@/components/admin/frame";
import { ImportCandidaturesForm } from "@/components/admin/import-candidatures-form";
import { csvColumns } from "@/corpus/candidature-import";
import {
  candidatureStatusLabels,
  candidatureTypeLabels,
} from "@/corpus/candidature-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

/** What each column of the CSV holds, as said on the page. */
const columnHints: Record<(typeof csvColumns)[number]["key"], string> = {
  type: "Annonce, Spontanée ou Transmission (obligatoire).",
  recipient: "L'entreprise ou l'organisme (obligatoire hors Annonce).",
  title: "Le poste (obligatoire pour une Annonce).",
  url: "Le lien de l'offre : une Annonce déjà enregistrée avec ce lien est reprise.",
  plateforme: "Le site de l'offre (LinkedIn, Indeed…).",
  offerDate: "La date de publication de l'offre.",
  sentAt: "La date d'envoi (obligatoire sauf « à envoyer »).",
  status:
    "À envoyer, envoyée, relancée, entretien, refusée, offre ou abandonnée (obligatoire).",
  statusAt: "La date du statut actuel (obligatoire après « envoyée »).",
  notes: "Ce que vous voulez garder.",
};

/** Imports the Candidatures sent before the Backoffice (ticket 11). */
export default async function ImporterCandidatures() {
  await requireSession();

  // Outside the Liste's master-detail (ticket 08): a page of its own, clear of the tab bar.
  return (
    <main className={`max-w-4xl space-y-8 ${pagePadding}`}>
      <EntryHeader
        title="Importer des Candidatures"
        listPath={newCandidaturePath}
        listTitle="Nouvelle Candidature"
      />
      <p className="text-muted">
        Vos candidatures d'avant le Backoffice, depuis un tableur : remplissez
        le modèle, enregistrez-le en CSV (séparateur « ; » ou « , »), puis
        vérifiez l'aperçu. Rien n'est enregistré tant qu'une ligne est en erreur
        ; les doublons sont ignorés. Les dates s'écrivent AAAA-MM-JJ ou
        JJ/MM/AAAA. Une réponse à une Annonce crée son Annonce, sans son texte.
        Les CV se joignent ensuite, depuis chaque Candidature.
      </p>
      <a
        href={`${importCandidaturesPath}/modele`}
        download
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
      >
        <Download aria-hidden="true" size={16} />
        Télécharger le modèle
      </a>
      <details className="rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]">
        <summary className="cursor-pointer font-medium">
          Les colonnes du modèle
        </summary>
        <dl className="mt-3 space-y-2">
          {csvColumns.map((column) => (
            <div key={column.key}>
              <dt className="font-medium">{column.label}</dt>
              <dd className="m-0 text-sm text-muted">
                {columnHints[column.key]}
              </dd>
            </div>
          ))}
        </dl>
      </details>
      <ImportCandidaturesForm
        action={importCandidaturesAction}
        labels={{
          types: candidatureTypeLabels,
          statuses: candidatureStatusLabels,
        }}
      />
    </main>
  );
}
