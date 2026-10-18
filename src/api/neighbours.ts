import { z } from "zod";

export const neighbourSchema = z
  .object({ id: z.string(), title: z.string() })
  .nullable();

export type Neighbour = z.infer<typeof neighbourSchema>;

/**
 * Le précédent et le suivant d'un élément dans une liste ordonnée.
 * La navigation boucle : le premier a pour précédent le dernier, et inversement.
 */
export function neighbours<T>(
  items: readonly T[],
  index: number,
  toRef: (item: T) => NonNullable<Neighbour>,
): { previous: Neighbour; next: Neighbour } {
  const count = items.length;
  if (count < 2) return { previous: null, next: null };
  const at = (i: number) => {
    const item = items[(i + count) % count];
    return item === undefined ? null : toRef(item);
  };
  return { previous: at(index - 1), next: at(index + 1) };
}
