import { ArrowDown, ArrowLeft, ArrowUp, Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { moveEntry } from "@/admin/collection-actions";
import type { Visibility } from "@/corpus/schema";
import { EntryLink } from "./entry-link";
import { ItemGroups } from "./item-groups";
import { type DefaultView, ListFilter } from "./list-filter";
import { ListHeading } from "./master-detail";

export type ListItem = {
  id: string;
  title: string;
  /** Shown to the right of the title: a period, a year. */
  aside?: string;
  detail: string;
  badges: string[];
  /** The badges that call for action, set off from the others: « à relancer ». */
  highlighted?: string[];
  /** A control of its own, under the card: the status menu of a Candidature. */
  action?: ReactNode;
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

/** Moves an element up or down in its order on the site (in its category, for a Skill). */
export function ReorderButtons({
  collection,
  id,
  title,
  first,
  last,
}: {
  collection: "skillCategories" | "skills" | "projects";
  id: string;
  title: string;
  first: boolean;
  last: boolean;
}) {
  return (
    <>
      <form action={moveEntry.bind(null, collection, id, -1)}>
        <button
          type="submit"
          disabled={first}
          aria-label={`Monter « ${title} »`}
          className={iconButtonClass}
        >
          <ArrowUp aria-hidden="true" size={18} />
        </button>
      </form>
      <form action={moveEntry.bind(null, collection, id, 1)}>
        <button
          type="submit"
          disabled={last}
          aria-label={`Descendre « ${title} »`}
          className={iconButtonClass}
        >
          <ArrowDown aria-hidden="true" size={18} />
        </button>
      </form>
    </>
  );
}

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
  filterable,
  defaultView,
}: {
  title: string;
  basePath: string;
  /** La page de création (« nouvelle » par défaut : Expérience, Compétence et Formation sont féminins). */
  newPath?: string;
  addLabel: string;
  groups: ListGroup[];
  note?: string;
  /** La collection, si ses éléments se réordonnent sur le site. */
  reorderable?: "skillCategories" | "skills" | "projects";
  /** Adds a text filter and the badges as filter tags. */
  filterable?: boolean;
  /** With `filterable`: what shows before a tag is chosen, when not everything does. */
  defaultView?: DefaultView;
}) {
  const headingId = `${basePath.split("/").at(-1)}-liste`;
  const count = groups.reduce((total, group) => total + group.items.length, 0);
  const renderItem = (item: ListItem, index: number, items: ListItem[]) => (
    <li
      key={item.id}
      className={item.action ? "flex flex-col" : "flex items-center gap-1"}
    >
      <EntryLink href={`${basePath}/${item.id}`}>
        <span className="flex items-baseline justify-between gap-2">
          <strong className="font-semibold">{item.title}</strong>
          {item.aside ? (
            <span className="text-xs whitespace-nowrap text-muted">
              {item.aside}
            </span>
          ) : null}
        </span>
        {item.detail ? (
          <span className="block text-[13px] text-muted">{item.detail}</span>
        ) : null}
        {item.badges.length > 0 ? (
          <span className="mt-1 flex flex-wrap gap-1">
            {item.badges.map((badge) => (
              <span
                key={badge}
                className={
                  item.highlighted?.includes(badge)
                    ? "rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent"
                    : "rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted"
                }
              >
                {badge}
              </span>
            ))}
          </span>
        ) : null}
      </EntryLink>
      {item.action}
      {reorderable ? (
        <ReorderButtons
          collection={reorderable}
          id={item.id}
          title={item.title}
          first={index === 0}
          last={index === items.length - 1}
        />
      ) : null}
    </li>
  );
  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="space-y-1 lg:px-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ListHeading id={headingId}>
            {title} <span className="font-medium text-muted">{count}</span>
          </ListHeading>
          <Link
            href={newPath}
            aria-label={addLabel}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-surface px-3 font-semibold text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
          >
            <Plus aria-hidden="true" size={16} strokeWidth={2} />
            Ajouter
          </Link>
        </div>
        {note ? <p className="m-0 text-xs text-muted">{note}</p> : null}
      </div>
      {filterable ? (
        <ListFilter
          label={`Filtrer : ${title}`}
          {...(defaultView ? { defaultView } : {})}
          groups={groups.map((group) => ({
            title: group.title,
            items: group.items.map((item, index, items) => ({
              id: item.id,
              text: [item.title, item.aside, item.detail, ...item.badges].join(
                " ",
              ),
              tags: item.badges,
              element: renderItem(item, index, items),
            })),
          }))}
        />
      ) : (
        <ItemGroups
          groups={groups.map((group) => ({
            title: group.title,
            items: group.items.map((item, index, items) => ({
              id: item.id,
              element: renderItem(item, index, items),
            })),
          }))}
        />
      )}
    </section>
  );
}

/**
 * L'en-tête d'une page d'édition ; le retour à la liste ne sert que sur petit écran,
 * sauf pour une page sans liste à côté (`alwaysBack` : les tables, 2026-11-01).
 */
export function EntryHeader({
  title,
  listPath,
  listTitle,
  alwaysBack = false,
}: {
  title: string;
  listPath: string;
  listTitle: string;
  alwaysBack?: boolean;
}) {
  return (
    <>
      <Link
        href={listPath}
        className={`inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted no-underline hover:text-ink ${alwaysBack ? "" : "lg:hidden"}`}
      >
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.8} />
        {listTitle}
      </Link>
      <h1 className="text-3xl font-bold">{title}</h1>
    </>
  );
}
