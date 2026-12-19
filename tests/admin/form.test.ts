import { describe, expect, it } from "vitest";
import { z } from "zod";
import { fieldErrors, formToObject, slugify, valueAt } from "@/admin/form";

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

  it("saves the line breaks of a text area as `\\n`, not as the browser sends them", () => {
    const data = form([["context.fr", "Un paragraphe.\r\n\r\nUn autre.\r\n"]]);

    expect(formToObject(data)).toEqual({
      context: { fr: "Un paragraphe.\n\nUn autre." },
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

    expect(fieldErrors(result.error, ["contact"])).toEqual({
      email: "Adresse e-mail invalide.",
      "links.0.url": "Adresse https:// invalide.",
      name: "Champ obligatoire.",
    });
  });

  it("propose un identifiant en kebab-case à partir d'un titre", () => {
    expect(slugify("Développeuse React – Ça marche !")).toBe(
      "developpeuse-react-ca-marche",
    );
  });

  it("rattache les erreurs d'un élément de liste à ses champs, les autres au formulaire", () => {
    const schema = z.object({
      experiences: z.array(z.object({ title: z.string().min(1) })),
      projects: z.array(z.object({ id: z.string() })),
    });
    const result = schema.safeParse({
      experiences: [{ title: "ok" }, { title: "" }],
      projects: [{}],
    });
    if (result.success) throw new Error("devait échouer");

    expect(fieldErrors(result.error, ["experiences", 1])).toEqual({
      title: "Champ obligatoire.",
      "": "projects.0.id : Champ obligatoire.",
    });
  });
});
