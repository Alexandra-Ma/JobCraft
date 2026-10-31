import Link from "next/link";
import { cvFormats } from "@/corpus/cv-files";
import type { CvRow } from "@/corpus/cv-store";
import { aimOf } from "@/generator/cv";
import { Card } from "./card";

const day = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Paris",
});

const fileClass =
  "inline-flex min-h-9 items-center rounded-full bg-surface px-3 text-xs font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:bg-neutral";

/**
 * The home page's « Derniers CV » (« Derniers CV générés » in direction A of the
 * design; the CV importés are there too): the most recent CV, each with its job, its
 * status and its files once written.
 */
export function LatestCvs({ cvs }: { cvs: CvRow[] }) {
  return (
    <Card
      id="derniers-cv"
      title="Derniers CV"
      aside={
        <Link href="/admin/cv" className="font-medium text-accent">
          Tout voir
        </Link>
      }
    >
      {cvs.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted">
          Aucun CV pour l'instant.{" "}
          <Link href="/admin/cv/nouveau" className="font-medium text-accent">
            Générer un CV
          </Link>
        </p>
      ) : (
        <ul className="m-0 list-none p-0">
          {cvs.map((cv) => (
            <li
              key={cv.id}
              className="space-y-1.5 border-b border-line-soft px-4 py-2.5 last:border-b-0"
            >
              <div className="flex items-baseline justify-between gap-2">
                <Link
                  href={`/admin/cv/${cv.id}`}
                  className="min-w-0 font-semibold text-ink [overflow-wrap:anywhere] hover:text-accent"
                >
                  {cv.name}
                </Link>
                <span className="shrink-0 text-xs text-muted">
                  {day.format(new Date(cv.createdAt))}
                </span>
              </div>
              {cv.source ? (
                <p className="text-[13px] text-muted">
                  {aimOf(cv.source).title}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted">
                  {cv.origin === "imported"
                    ? "importé"
                    : cv.status === "frozen"
                      ? "figé"
                      : "brouillon"}
                </span>
                <span className="flex-1" />
                {cv.generation === "done" && (cv.content || cv.files)
                  ? cvFormats
                      .filter((format) => cv.content || cv.files?.[format])
                      .map((format) => (
                        <a
                          key={format}
                          href={`/admin/cv-fichiers/${cv.id}/${format}`}
                          download
                          className={fileClass}
                          aria-label={`${format.toUpperCase()} de ${cv.name}`}
                        >
                          {format.toUpperCase()}
                        </a>
                      ))
                  : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
