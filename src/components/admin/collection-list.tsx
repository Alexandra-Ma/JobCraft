import { ArrowDown, ArrowLeft, ArrowUp, Plus } from "lucide-react";
import Link from "next/link";
import { moveEntry } from "@/admin/collection-actions";
import type { Visibility } from "@/corpus/schema";
import { EntryLink } from "./entry-link";
import { ListHeading } from "./master-detail";

export type ListItem = {
  id: string;
  title: string;
  detail: string;
  badges: string[];
};

/** The badges of an element in its list: private, provisional, featured. */
export function badgesOf({
  visibility,
  draft,
  featured,
}: {
  visibility: Visibility;
  draft?: true;
  featured?: true;
}): string[] {
  return [
    visibility === "prive" ? "privé" : "",
    draft ? "provisoire" : "",
    featured ? "phare" : "",
  ].filter(Boolean);
}

const iconButtonClass =
  "inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-neutral disabled:opacity-40";

export type ListGroup = { title?: string; items: ListItem[] };

/**
 * La liste d'une collection : ses éléments dans l'ordre du site, leurs badges, et de quoi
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
  const headingId = `${basePath.split("/").at(-1)}-liste`;
  return (
    <section aria-labelledby={headingId} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ListHeading id={headingId}>{title}</ListHeading>
        <Link
          href={newPath}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 font-semibold text-white no-underline hover:bg-brand-hover"
        >
          <Plus aria-hidden="true" size={16} strokeWidth={2} />
          {addLabel}
        </Link>
      </div>
      {note ? <p className="text-muted">{note}</p> : null}
      {groups.map((group) => (
        <section key={group.title ?? "tout"} className="space-y-2">
          {group.title ? (
            <h3 className="text-base font-semibold">{group.title}</h3>
          ) : null}
          <ol className="m-0 list-none divide-y divide-line-soft rounded-xl bg-surface p-0 shadow-[0_0_0_1px_var(--line)]">
            {group.items.map((item, index) => (
              <li
                key={item.id}
                className="flex items-center gap-2 py-2 pr-1 pl-4"
              >
                <div className="min-w-0 flex-1">
                  <EntryLink href={`${basePath}/${item.id}`}>
                    {item.title}
                  </EntryLink>
                  <p className="m-0 text-muted">{item.detail}</p>
                  {item.badges.length > 0 ? (
                    <p className="m-0 mt-1 flex flex-wrap gap-1">
                      {item.badges.map((badge) => (
                        <span
                          key={badge}
                          className="rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted"
                        >
                          {badge}
                        </span>
                      ))}
                    </p>
                  ) : null}
                </div>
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
    </section>
  );
}

/** L'en-tête d'une page d'édition ; le retour à la liste ne sert que sur petit écran. */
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
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted no-underline hover:text-ink lg:hidden"
      >
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.8} />
        {listTitle}
      </Link>
      <h1 className="text-3xl font-bold">{title}</h1>
    </>
  );
}
