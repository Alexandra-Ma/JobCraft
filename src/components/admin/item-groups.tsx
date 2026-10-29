import type { ReactNode } from "react";

export type RenderedGroup = {
  title?: string;
  items: { id: string; element: ReactNode }[];
};

/** The groups of a collection list, each item already rendered. */
export function ItemGroups({ groups }: { groups: RenderedGroup[] }) {
  return groups.map((group) => (
    <section key={group.title ?? "tout"} className="space-y-1">
      {group.title ? (
        <h3 className="px-2 pt-2 text-xs font-semibold tracking-wide text-muted uppercase">
          {group.title}
        </h3>
      ) : null}
      <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
        {group.items.map((item) => item.element)}
      </ol>
    </section>
  ));
}
