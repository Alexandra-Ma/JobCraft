import { ArrowDown, ArrowLeft, ArrowUp, Plus } from "lucide-react";
import Link from "next/link";
import { moveEntry } from "@/admin/collection-actions";
import type { Visibility } from "@/corpus/schema";

export type ListItem = {
  id: string;
  title: string;
  detail: string;
  visibility: Visibility;
};

const iconButtonClass =
  "inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-neutral disabled:opacity-40";

export type ListGroup = { title?: string; items: ListItem[] };

/**
 * La page d'une collection : ses éléments dans l'ordre du site, leur Visibilité, et de quoi
 * en ajouter. Seuls les Projets et les Compétences (dans leur catégorie) se réordonnent :
 * les Expériences et les Formations sont triées par date sur le site.
 */
export function CollectionList({
  title,
  basePath,
  newPath = `${basePath}/nouvelle`,
  addLabel,
  groups,
  note,
  reorderable,
}: {
  title: string;
  basePath: string;
  /** La page de création (« nouvelle » par défaut : Expérience, Compétence et Formation sont féminins). */
  newPath?: string;
  addLabel: string;
  groups: ListGroup[];
  note?: string;
  /** La collection, si ses éléments se réordonnent sur le site. */
  reorderable?: "skills" | "projects";
}) {
  return (
    <main className="space-y-8">
      <Link
        href="/admin"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted no-underline hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.8} />
        Backoffice
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">{title}</h1>
        <Link
          href={newPath}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-5 font-semibold text-white no-underline hover:bg-brand-hover"
        >
          <Plus aria-hidden="true" size={16} strokeWidth={2} />
          {addLabel}
        </Link>
      </div>
      {note ? <p className="text-muted">{note}</p> : null}
      {groups.map((group) => (
        <section key={group.title ?? "tout"} className="space-y-3">
          {group.title ? (
            <h2 className="text-xl font-semibold">{group.title}</h2>
          ) : null}
          <ol className="divide-y divide-line-soft rounded-xl bg-surface shadow-[0_0_0_1px_var(--line)]">
            {group.items.map((item, index) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-2">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`${basePath}/${item.id}`}
                    className="font-medium text-brand"
                  >
                    {item.title}
                  </Link>
                  <p className="m-0 text-sm text-muted">{item.detail}</p>
                </div>
                {item.visibility === "prive" ? (
                  <span className="rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted">
                    privé
                  </span>
                ) : null}
                {reorderable ? (
                  <>
                    <form
                      action={moveEntry.bind(null, reorderable, item.id, -1)}
                    >
                      <button
                        type="submit"
                        disabled={index === 0}
                        aria-label={`Monter « ${item.title} »`}
                        className={iconButtonClass}
                      >
                        <ArrowUp aria-hidden="true" size={18} />
                      </button>
                    </form>
                    <form
                      action={moveEntry.bind(null, reorderable, item.id, 1)}
                    >
                      <button
                        type="submit"
                        disabled={index === group.items.length - 1}
                        aria-label={`Descendre « ${item.title} »`}
                        className={iconButtonClass}
                      >
                        <ArrowDown aria-hidden="true" size={18} />
                      </button>
                    </form>
                  </>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </main>
  );
}

/** L'en-tête d'une page d'édition, avec le retour à la liste. */
export function EntryHeader({
  title,
  listPath,
  listTitle,
}: {
  title: string;
  listPath: string;
  listTitle: string;
}) {
  return (
    <>
      <Link
        href={listPath}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted no-underline hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.8} />
        {listTitle}
      </Link>
      <h1 className="text-3xl font-bold">{title}</h1>
    </>
  );
}
