import { z } from "zod";
import type { PublicCorpus } from "@/corpus/schema";

export const contactSchema = z
  .object({
    email: z.string(),
    links: z.array(
      z.object({ id: z.string(), label: z.string(), url: z.string() }),
    ),
  })
  .meta({
    id: "Contact",
    description: "Les moyens de joindre Alexandra (pas de téléphone).",
  });

export type Contact = z.infer<typeof contactSchema>;

/** Aucun paramètre : ni langue ni filtre. */
export const contactQuery = z.object({});

export function getContact(corpus: PublicCorpus): Contact {
  return corpus.contact;
}
