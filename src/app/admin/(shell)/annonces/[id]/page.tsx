import Link from "next/link";
import { notFound } from "next/navigation";
import {
  deleteAnnonceAction,
  setAnnonceStatusAction,
  updateAnnonceAction,
} from "@/admin/annonce-actions";
import { annoncesPath, cvPath } from "@/admin/sections";
import { requireSession } from "@/admin/session";
import { annonceUsagesOf } from "@/admin/usages";
import { AnnonceEditForm } from "@/components/admin/annonce-edit-form";
import { GenerateFromAnnonce } from "@/components/admin/annonce-generate";
import { AnnonceStatusButtons } from "@/components/admin/annonce-status";
import { EntryHeader } from "@/components/admin/collection-list";
import { DeleteForm } from "@/components/admin/delete-form";
import {
  annonceStatusLabels,
  annonceStore,
  deadStatuses,
} from "@/corpus/annonce-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

const readFrom = {
  pasted: "Texte collé",
  "json-ld": "Lu sur la page de l'offre, avec ses données structurées",
  "page-text": "Lu sur la page de l'offre",
} as const;

/** An Annonce: what was detected, to correct; its text, kept as it was; its CV. */
export default async function Annonce({
  params,
}: PageProps<"/admin/annonces/[id]">) {
  await requireSession();
  const { id } = await params;
  const store = annonceStore();
  const row = /^\d+$/.test(id) ? store.get(Number(id)) : undefined;
  if (!row) notFound();
  const { annonce } = row;
  // The same offer seen on another Plateforme: to answer there too (ADR 0009).
  const { otherPlateforme } = store.similar(annonce, row.id);

  return (
    <div className="space-y-8">
      <EntryHeader
        title={annonce.title}
        listPath={annoncesPath}
        listTitle="Annonces"
      />
      <p className="flex flex-wrap items-center gap-2 text-muted">
        <span className="rounded-full bg-neutral px-2 py-0.5 text-xs font-medium">
          {annonceStatusLabels[row.status]}
        </span>
        Ajoutée le {longDay.format(new Date(row.createdAt))} ·{" "}
        {readFrom[annonce.extraction]}
      </p>
      <AnnonceStatusButtons
        status={row.status}
        action={setAnnonceStatusAction.bind(null, row.id)}
      />

      {otherPlateforme.length > 0 ? (
        <aside
          aria-labelledby="semblables"
          className="space-y-2 rounded-xl bg-accent-soft p-4"
        >
          <h2 id="semblables" className="text-base font-semibold">
            Offre semblable sur une autre Plateforme
          </h2>
          <ul className="m-0 list-none space-y-1 p-0">
            {otherPlateforme.map((sister) => (
              <li key={sister.id}>
                <Link href={`${annoncesPath}/${sister.id}`}>
                  {sister.annonce.plateforme ?? "Sans Plateforme"} ·{" "}
                  {sister.annonce.title}
                </Link>{" "}
                <span className="text-muted">
                  ({annonceStatusLabels[sister.status]})
                </span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-sm text-muted">
            Répondez sur chaque Plateforme : chaque Annonce aura sa Candidature.
          </p>
        </aside>
      ) : null}

      <AnnonceEditForm
        action={updateAnnonceAction.bind(null, row.id)}
        initial={{
          title: annonce.title,
          company: annonce.company ?? "",
          url: annonce.url ?? "",
          plateforme: annonce.plateforme ?? "",
          postedAt: annonce.postedAt ?? "",
        }}
        plateformes={store
          .plateformes()
          .map(({ name, domains }) => ({ name, domains }))}
      />

      <section aria-labelledby="cv-de-l-annonce" className="space-y-3">
        <h2 id="cv-de-l-annonce" className="text-lg font-semibold">
          CV
        </h2>
        {row.cvs.length > 0 ? (
          <ul className="m-0 list-none space-y-1 p-0">
            {row.cvs.map((cv) => (
              <li key={cv.id}>
                <Link href={`${cvPath}/${cv.id}`}>{cv.name}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">
            Aucun CV n'a encore été généré pour elle.
          </p>
        )}
        {/* An Annonce not kept or expired gets no more CV. */}
        {deadStatuses.includes(row.status) ? null : (
          <GenerateFromAnnonce annonceId={row.id} />
        )}
      </section>

      {annonce.keywords.length > 0 ? (
        <section aria-labelledby="mots-cles" className="space-y-2">
          <h2 id="mots-cles" className="text-lg font-semibold">
            Mots-clés
          </h2>
          <p className="text-muted">{annonce.keywords.join(", ")}</p>
        </section>
      ) : null}

      <section aria-labelledby="texte" className="space-y-2">
        <h2 id="texte" className="text-lg font-semibold">
          Texte de l'Annonce
        </h2>
        <p className="text-sm text-muted">
          Gardé tel qu'il était : il ne se modifie pas.
        </p>
        <div className="rounded-xl bg-surface p-4 whitespace-pre-wrap break-words shadow-[0_0_0_1px_var(--line)]">
          {annonce.text}
        </div>
      </section>

      <DeleteForm
        action={deleteAnnonceAction.bind(null, row.id)}
        name="cette Annonce"
        usages={annonceUsagesOf(row)}
        consequence="C'est définitif : l'Annonce et son texte disparaissent du Backoffice. Pour une offre que vous ne retenez pas, préférez « Non retenue » : elle reste archivée."
      />
    </div>
  );
}
