import { z } from "zod";
import type { Corpus } from "@/corpus/schema";
import type { Outcome } from "../http";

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

export function getContact(corpus: Corpus): Outcome {
  const body: Contact = corpus.contact;
  return { body };
}
