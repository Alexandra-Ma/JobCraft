"use client";

import { type ReactNode, useEffect, useState } from "react";
import { listTagParam } from "@/admin/sections";
import { ItemGroups } from "./item-groups";

type FilterableItem = {
  id: string;
  /** What the text filter searches: everything the card shows. */
  text: string;
  tags: string[];
  element: ReactNode;
};

export type FilterableGroup = { title?: string; items: FilterableItem[] };

export type DefaultView = { label: string; hiddenTags: string[] };

/** Lower case, without accents: « expérience » matches « Experience ». */
const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * A collection list with a text filter and one tag at a time (the badges of its cards).
 * Each word typed must appear somewhere on the card. `?badge=` in the address chooses
 * a tag on arrival.
 */
export function ListFilter({
  label,
  groups,
  defaultView,
}: {
  label: string;
  groups: FilterableGroup[];
  /**
   * What shows before a tag is chosen, when not everything does: the items with one of
   * `hiddenTags` wait for their tag to be chosen.
   */
  defaultView?: DefaultView;
}) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  // A link may choose the tag (the home page's « à traiter »): read once, on arrival.
  useEffect(() => {
    const chosen = new URLSearchParams(window.location.search).get(
      listTagParam,
    );
    if (chosen !== null) setTag(chosen);
  }, []);
  // The tag chosen stays in the address, without a navigation: a reload keeps it.
  const choose = (next: string | null) => {
    setTag(next);
    const url = new URL(window.location.href);
    if (next === null) url.searchParams.delete(listTagParam);
    else url.searchParams.set(listTagParam, next);
    window.history.replaceState(window.history.state, "", url);
  };

  const items = groups.flatMap((group) => group.items);
  const tags = [...new Set(items.flatMap((item) => item.tags))].map((name) => ({
    name,
    count: items.filter((item) => item.tags.includes(name)).length,
  }));
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shownByDefault = (item: FilterableItem) =>
    !item.tags.some((name) => defaultView?.hiddenTags.includes(name));
  const matches = (item: FilterableItem) =>
    (tag === null ? shownByDefault(item) : item.tags.includes(tag)) &&
    words.every((word) => fold(item.text).includes(word));
  const shown = groups
    .map((group) => ({ ...group, items: group.items.filter(matches) }))
    .filter((group) => group.items.length > 0);
  const count = shown.reduce((total, group) => total + group.items.length, 0);

  const chipClass =
    "inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold aria-pressed:bg-accent-soft aria-pressed:text-accent";

  return (
    <div className="space-y-3">
      <div className="space-y-2 lg:px-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={label}
          placeholder="Filtrer…"
          className="min-h-11 w-full rounded-lg bg-surface px-3 shadow-[0_0_0_1px_var(--line)] focus:shadow-[0_0_0_1px_var(--accent)]"
        />
        <fieldset className="m-0 flex flex-wrap gap-1.5 border-0 p-0">
          <legend className="sr-only">Filtrer par badge</legend>
          <button
            type="button"
            aria-pressed={tag === null}
            onClick={() => choose(null)}
            className={`${chipClass} bg-neutral text-muted`}
          >
            {defaultView?.label ?? "Tout"} ·{" "}
            {items.filter(shownByDefault).length}
          </button>
          {tags.map(({ name, count: tagCount }) => (
            <button
              key={name}
              type="button"
              aria-pressed={tag === name}
              onClick={() => choose(tag === name ? null : name)}
              className={`${chipClass} bg-neutral text-muted`}
            >
              {name} · {tagCount}
            </button>
          ))}
        </fieldset>
      </div>
      <output className="sr-only">
        {count === items.length ? "" : `${count} sur ${items.length}`}
      </output>
      {count === 0 ? (
        <p className="m-0 px-2 text-muted">Aucun résultat.</p>
      ) : (
        <ItemGroups groups={shown} />
      )}
    </div>
  );
}
