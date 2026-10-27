import { describe, expect, it } from "vitest";
import { z } from "zod";
import { fieldErrors, formToObject, valueAt } from "@/admin/form";

const form = (entries: [string, string][]) => {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
};

describe("formulaires du Backoffice", () => {
  it("reconstruit l'objet à partir des chemins, sans les champs vides", () => {
    const data = form([
      ["$ACTION_ID_abc", ""],
      ["name", " Alexandra "],
      ["title.fr", "Développeuse"],
      ["title.en", ""],
      ["links.0.id", "github"],
      ["links.1.id", "gitlab"],
    ]);

    expect(formToObject(data)).toEqual({
      name: "Alexandra",
      title: { fr: "Développeuse" },
      links: [{ id: "github" }, { id: "gitlab" }],
    });
  });

  it("relit une valeur par son chemin", () => {
    expect(valueAt({ title: { fr: "Dev" } }, "title.fr")).toBe("Dev");
    expect(valueAt({ links: [{ url: "https://x" }] }, "links.0.url")).toBe(
      "https://x",
    );
    expect(valueAt(undefined, "title.fr")).toBe("");
  });

  it("donne les erreurs en français, par champ de l'entité", () => {
    const schema = z.object({
      contact: z.object({
        email: z.email(),
        links: z.array(z.object({ url: z.url({ protocol: /^https$/ }) })),
        name: z.string().min(1),
      }),
    });
    const result = schema.safeParse({
      contact: { email: "x", links: [{ url: "http://a.fr" }] },
    });
    if (result.success) throw new Error("devait échouer");

    expect(fieldErrors(result.error, "contact")).toEqual({
      email: "Adresse e-mail invalide.",
      "links.0.url": "Adresse https:// invalide.",
      name: "Champ obligatoire.",
    });
  });
});
