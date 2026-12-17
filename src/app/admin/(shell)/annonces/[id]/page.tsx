import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Newspaper,
  Send,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  deleteAnnonceAction,
  setAnnonceReasonAction,
  setAnnonceStatusAction,
  updateAnnonceAction,
} from "@/admin/annonce-actions";
import { createCandidatureAction } from "@/admin/candidature-actions";
import {
  annoncesPath,
  candidaturesPath,
  cvPath,
  searchesPath,
} from "@/admin/sections";
import { requireSession } from "@/admin/session";
import {
  annonceStatusTones,
  candidatureStatusTones,
} from "@/admin/status-tones";
import { annonceUsagesOf } from "@/admin/usages";
import { AnnonceEditForm } from "@/components/admin/annonce-edit-form";
import { GenerateFromAnnonce } from "@/components/admin/annonce-generate";
import { AnnonceReason } from "@/components/admin/annonce-reason";
import { AnnonceStatusButtons } from "@/components/admin/annonce-status";
import {
  annonceListQuery,
  annonceNeighbours,
  annonceTableRows,
} from "@/components/admin/annonce-table";
import { CandidatureForm } from "@/components/admin/candidature-form";
import { DeleteForm } from "@/components/admin/delete-form";
import { EntryPage } from "@/components/admin/entry-page";
import { LinkCard } from "@/components/admin/link-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { isReasoned } from "@/corpus/annonce-moves";
import {
  annonceStatusLabels,
  annonceStore,
  deadStatuses,
} from "@/corpus/annonce-store";
import {
  candidatureStatusLabels,
  candidatureStore,
  candidatureTypeLabels,
  parisToday,
} from "@/corpus/candidature-store";
import { type CvRow, cvStore } from "@/corpus/cv-store";
import { searchStore } from "@/corpus/search-store";

// Reads the session: navigating here waits for the server (no instant navigation).
export const instant = false;

const longDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

/** What a CV is, on its card. */
const cvBadge = (cv: CvRow | undefined) =>
  cv === undefined
    ? undefined
    : cv.origin === "imported"
      ? "importé"
      : cv.status === "frozen"
        ? "figé"
        : "brouillon";

/** A CV offered for the Candidature. */
const toChoice = (cv: CvRow) => ({
  id: cv.id,
  name: cv.name,
  frozen: cv.status === "frozen",
});

const readFrom = {
  pasted: "Texte collé",
  "json-ld": "Lu sur la page de l'offre, avec ses données structurées",
  "page-text": "Lu sur la page de l'offre",
} as const;

const stepShape =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-sm font-medium";
const stepClass = `${stepShape} bg-surface text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral`;
// At an end of the list: flat and muted, still readable (no lowered opacity).
const stepEndClass = `${stepShape} text-muted`;

/**
 * A step to the Annonce before or after this one in the list; at an end of the list,
 * said but not followed. Below `sm`, the arrow alone, its name still read.
 */
function Step({
  href,
  direction,
}: {
  href: string | undefined;
  direction: "previous" | "next";
}) {
  const label = (
    <span className="sr-only sm:not-sr-only">
      {direction === "previous" ? "Précédente" : "Suivante"}
    </span>
  );
  const content =
    direction === "previous" ? (
      <>
        <ChevronLeft aria-hidden="true" size={16} strokeWidth={1.8} />
        {label}
      </>
    ) : (
      <>
        {label}
        <ChevronRight aria-hidden="true" size={16} strokeWidth={1.8} />
      </>
    );
  return href ? (
    <Link href={href} className={stepClass}>
      {content}
    </Link>
  ) : (
    // An end of the list: no link, and said so to who cannot see it greyed.
    <span className={stepEndClass}>
      {content}
      <span className="sr-only">
        {direction === "previous"
          ? "(c'est la première de la liste)"
          : "(c'est la dernière de la liste)"}
      </span>
    </span>
  );
}

/** An Annonce: what was detected and its text, to correct; its CV; its Candidature. */
export default async function Annonce({
  params,
  searchParams,
}: PageProps<"/admin/annonces/[id]">) {
  await requireSession();
  const { id } = await params;
  // From a CV's page (ticket 06): that CV chosen, already sent once frozen for it.
  const from = await searchParams;
  const chosenCv =
    typeof from.cv === "string" && /^\d+$/.test(from.cv)
      ? Number(from.cv)
      : undefined;
  const store = annonceStore();
  const row = /^\d+$/.test(id) ? store.get(Number(id)) : undefined;
  if (!row) notFound();
  const { annonce } = row;
  // The list it was opened from, by its address: to walk it, and to go back to it.
  const listQuery = annonceListQuery(from);
  const neighbours = annonceNeighbours(
    annonceTableRows(
      store.list(),
      candidatureStore().list(),
      searchStore().foundBy(),
    ),
    from,
    row.id,
  );
  const stepTo = (neighbour: { id: number } | undefined) =>
    neighbour ? `${annoncesPath}/${neighbour.id}${listQuery}` : undefined;
  const candidature =
    row.candidatureId === undefined
      ? undefined
      : candidatureStore().get(row.candidatureId);
  const cvs = cvStore().list();
  // The same offer seen on another Plateforme: to answer there too (ADR 0009).
  const { otherPlateforme } = store.similar(annonce, row.id);
  const searches = searchStore();
  const foundBy = new Set(
    searches
      .foundBy()
      .filter((link) => link.annonceId === row.id)
      .map((link) => link.searchId),
  );
  const finders = searches.all().filter((search) => foundBy.has(search.id));

  return (
    <EntryPage
      title={annonce.title}
      listPath={`${annoncesPath}${listQuery}`}
      listTitle="Annonces"
      nav={
        <nav aria-label="D'une Annonce à l'autre" className="flex gap-2">
          <Step href={stepTo(neighbours.previous)} direction="previous" />
          <Step href={stepTo(neighbours.next)} direction="next" />
        </nav>
      }
    >
      <p className="flex flex-wrap items-center gap-2 text-muted">
        <StatusBadge tone={annonceStatusTones[row.status]}>
          {annonceStatusLabels[row.status]}
        </StatusBadge>
        Ajoutée le {longDay.format(new Date(row.createdAt))} ·{" "}
        {row.archived ? readFrom[annonce.extraction] : "Importée d'un CSV"}
      </p>
      {finders.length > 0 ? (
        <p className="text-muted">
          {finders.length === 1
            ? "Trouvée par le Profil de recherche "
            : "Trouvée par les Profils de recherche "}
          {finders.map((search, index) => (
            <span key={search.id}>
              {index > 0 ? ", " : ""}
              {search.archivedAt ? (
                `« ${search.name} » (archivé)`
              ) : (
                <Link
                  href={`${searchesPath}/${search.id}`}
                  className="font-medium text-accent"
                >
                  « {search.name} »
                </Link>
              )}
            </span>
          ))}
          .
        </p>
      ) : null}
      {isReasoned(row.status) ? (
        <AnnonceReason
          status={row.status}
          since={longDay.format(new Date(row.statusAt))}
          {...(row.statusReason ? { reason: row.statusReason } : {})}
          action={setAnnonceReasonAction.bind(null, row.id)}
        />
      ) : null}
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
          <ul className="m-0 list-none space-y-2 p-0">
            {otherPlateforme.map((sister) => (
              <li key={sister.id}>
                <LinkCard
                  href={`${annoncesPath}/${sister.id}`}
                  icon={Newspaper}
                  title={sister.annonce.title}
                  detail={sister.annonce.plateforme ?? "Sans Plateforme"}
                  badge={annonceStatusLabels[sister.status]}
                  tone={annonceStatusTones[sister.status]}
                />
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
          deadline: annonce.deadline ?? "",
          // As a text area holds it: a text pasted before 2026-12 kept its `\r\n`.
          text: annonce.text.replaceAll("\r\n", "\n"),
        }}
        textRequired={row.archived}
        plateformes={store
          .plateformes()
          .map(({ name, domains }) => ({ name, domains }))}
      />

      <section aria-labelledby="cv-de-l-annonce" className="space-y-3">
        <h2 id="cv-de-l-annonce" className="text-lg font-semibold">
          CV
        </h2>
        {row.cvs.length > 0 ? (
          <ul className="m-0 list-none space-y-2 p-0">
            {row.cvs.map((cv) => (
              <li key={cv.id}>
                <LinkCard
                  href={`${cvPath}/${cv.id}`}
                  icon={FileText}
                  title={cv.name}
                  badge={cvBadge(cvs.find((known) => known.id === cv.id))}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">
            Aucun CV n'a encore été généré pour elle.
          </p>
        )}
        {/* An Annonce not kept or expired gets no more CV. */}
        {/* Nor one imported from a CSV: no text to write it for. */}
        {deadStatuses.includes(row.status) || !row.archived ? null : (
          <GenerateFromAnnonce annonceId={row.id} />
        )}
      </section>

      <section aria-labelledby="candidature-de-l-annonce" className="space-y-3">
        <h2 id="candidature-de-l-annonce" className="text-lg font-semibold">
          Candidature
        </h2>
        {candidature ? (
          <LinkCard
            href={`${candidaturesPath}/${candidature.id}`}
            icon={Send}
            title="Sa Candidature"
            detail={candidatureTypeLabels[candidature.type]}
            badge={candidatureStatusLabels[candidature.status]}
            tone={candidatureStatusTones[candidature.status]}
          />
        ) : deadStatuses.includes(row.status) ? (
          <p className="text-muted">
            Une Annonce {annonceStatusLabels[row.status]} n'a pas de
            Candidature.
          </p>
        ) : (
          <CandidatureForm
            action={createCandidatureAction.bind(null, row.id)}
            cvs={{
              ofAnnonce: cvs
                .filter(
                  (cv) =>
                    cv.annonceId === row.id &&
                    (cv.generation === "done" || cv.generation === "running"),
                )
                .map(toChoice),
              others: cvs
                .filter(
                  (cv) => cv.annonceId !== row.id && cv.status === "frozen",
                )
                .map(toChoice),
            }}
            today={parisToday()}
            setAside={row.status === "ecartee"}
            initial={{
              ...(chosenCv === undefined ? {} : { cvId: chosenCv }),
              ...("envoyee" in from ? { status: "envoyee" as const } : {}),
            }}
          />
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

      <DeleteForm
        action={deleteAnnonceAction.bind(null, row.id)}
        name="cette Annonce"
        usages={annonceUsagesOf(row)}
        consequence="C'est définitif : l'Annonce et son texte disparaissent du Backoffice. Pour une offre que vous ne retenez pas, préférez « Non retenue » : elle reste archivée."
      />
    </EntryPage>
  );
}
