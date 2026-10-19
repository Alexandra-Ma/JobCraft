import { z } from "zod";
import { defaultLang, langs } from "./lang";

export const langParam = z
  .enum(langs)
  .default(defaultLang)
  .meta({ description: "Langue du contenu (français par défaut)." });

/** Paramètres communs à toutes les Routes de contenu. */
export const contentQuery = z.object({ lang: langParam });

/** Enveloppe d'une collection : les filtres appliqués et le nombre d'éléments, puis les éléments. */
export function collectionSchema<
  Item extends z.ZodType,
  Meta extends z.ZodRawShape,
>(id: string, item: Item, meta: Meta) {
  return z
    .object({
      meta: z.object({ ...meta, count: z.number().int() }),
      data: z.array(item),
    })
    .meta({ id });
}
