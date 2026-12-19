import { describe, expect, it } from "vitest";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import type { CvSource, GeneratedCv } from "@/generator/cv";
import { cvCatalog } from "@/generator/cv-catalog";
import {
  applyEdit,
  type CvEdit,
  cvEditSchema,
  toEdit,
  unknownFacts,
} from "@/generator/cv-edit";
import { factIndex } from "@/generator/facts";
import { generateCv } from "@/generator/generate";
import { demoProvider } from "@/generator/provider";

const corpus = () => corpusStore().readComplete();
const catalog = () => cvCatalog(corpus());
const store = () => openCvStore(corpusStore().connection());
const source: CvSource = {
  kind: "cible",
  cible: { title: "Développeuse React", keywords: ["React"] },
};

/** A CV written by the demo Provider, and its edit as the form starts. */
async function draft() {
  const id = await generateCv(corpus(), source, demoProvider, store());
  const cv = store().get(id);
  if (!cv?.content) throw new Error("No CV written.");
  return { id, content: cv.content, edit: toEdit(cv.name, cv.content) };
}

const experiences = (cv: GeneratedCv) =>
  cv.sections.find((section) => section.kind === "experience");

describe("Relecture d'un CV brouillon", () => {
  it("sans modification, le CV reste le même", async () => {
    const { content, edit } = await draft();

    expect(applyEdit(content, edit, catalog())).toEqual(content);
  });

  it("une puce réécrite garde ses Faits ; une puce ajoutée est « ajoutée à la main »", async () => {
    const { content, edit } = await draft();
    const section = edit.sections[0];
    if (section?.kind !== "experience") throw new Error("Experience first.");
    const item = section.items[0];
    if (!item?.bullets[0]) throw new Error("A bullet expected.");
    item.bullets[0] = { ...item.bullets[0], text: "Réécrite." };
    item.bullets.push({ text: "Ajoutée." });

    const edited = experiences(applyEdit(content, edit, catalog()));

    const bullets =
      edited?.kind === "experience" ? edited.items[0]?.bullets : [];
    expect(bullets?.[0]).toEqual({
      text: "Réécrite.",
      facts: expect.arrayContaining([expect.any(String)]),
    });
    expect(bullets?.at(-1)).toEqual({ text: "Ajoutée.", manual: true });
  });

  it("l'employeur, les dates et le lieu restent ceux du Corpus ; l'ordre et l'intitulé suivent la relecture", async () => {
    const { content, edit } = await draft();
    const section = edit.sections[0];
    if (section?.kind !== "experience" || section.items.length < 2) {
      throw new Error("Two Experiences expected.");
    }
    section.items.reverse();
    const first = section.items[0];
    if (!first) throw new Error("An Experience expected.");
    first.title = "Intitulé revu";

    const edited = experiences(applyEdit(content, edit, catalog()));
    const saved = experiences(content);
    if (edited?.kind !== "experience" || saved?.kind !== "experience") {
      throw new Error("Experience sections expected.");
    }
    const original = saved.items.find((item) => item.experienceId === first.id);
    expect(edited.items[0]).toMatchObject({
      experienceId: first.id,
      title: "Intitulé revu",
      employer: original?.employer,
      start: original?.start,
      location: original?.location,
    });
  });

  it("une section vidée disparaît, et l'ordre des sections suit la relecture", async () => {
    const { content, edit } = await draft();
    const kinds = edit.sections.map((section) => section.kind);
    const skills = edit.sections.find((section) => section.kind === "skills");
    if (skills?.kind !== "skills") throw new Error("Skills expected.");
    skills.skills = [];
    edit.sections.reverse();

    const edited = applyEdit(content, edit, catalog());

    expect(edited.sections.map((section) => section.kind)).toEqual(
      kinds.filter((kind) => kind !== "skills").reverse(),
    );
  });

  it("un élément absent du CV enregistré et du Corpus est ignoré", async () => {
    const { content, edit } = await draft();
    const section = edit.sections[0];
    if (section?.kind !== "experience") throw new Error("Experience first.");
    section.items.push({ id: "inventee", title: "Inventée", bullets: [] });

    const edited = experiences(applyEdit(content, edit, catalog()));

    expect(
      edited?.kind === "experience" &&
        edited.items.some((item) => item.experienceId === "inventee"),
    ).toBe(false);
  });

  it("une Expérience retirée du CV enregistré se rajoute depuis le Corpus, avec ses missions et leurs Faits", async () => {
    const { content, edit } = await draft();
    const section = edit.sections[0];
    if (section?.kind !== "experience") throw new Error("Experience first.");
    const removed = section.items.pop();
    if (!removed) throw new Error("An Experience expected.");
    const without = applyEdit(content, edit, catalog());
    const offered = catalog().experiences.find(
      (item) => item.experienceId === removed.id,
    );
    if (!offered) throw new Error("The catalogue holds every Experience.");

    const again = toEdit("CV", without);
    const experience = again.sections[0];
    if (experience?.kind !== "experience") throw new Error("Experience first.");
    experience.items.push({
      id: offered.experienceId,
      title: offered.title,
      bullets: offered.bullets.map((bullet) =>
        "facts" in bullet ? bullet : { text: bullet.text },
      ),
    });
    const edited = experiences(applyEdit(without, again, catalog()));

    expect(unknownFacts(again, factIndex(corpus()))).toEqual({});
    expect(
      edited?.kind === "experience" ? edited.items.at(-1) : undefined,
    ).toEqual(offered);
    const origin = corpus().experiences.find((e) => e.id === removed.id);
    expect(offered.bullets.map((bullet) => bullet.text)).toEqual([
      ...(origin?.missions ?? []).map((mission) => mission.fr),
      ...(origin?.achievements ?? []).map((achievement) => achievement.fr),
    ]);
  });

  it("une section retirée se recrée avec un élément du Corpus : Compétence, Formation, Langue", async () => {
    const { content } = await draft();
    const bare = { ...content, sections: [] };
    const offered = catalog();
    const [skill] = offered.skills;
    const [language] = offered.languages;
    const [education] = offered.education;
    if (!skill || !language || !education) {
      throw new Error("Fixtures with a Skill, a language and a Formation.");
    }
    const edit: CvEdit = {
      ...toEdit("CV", bare),
      sections: [
        { kind: "skills", skills: [skill.skillId, skill.skillId] },
        { kind: "education", items: [{ id: education.educationId }] },
        { kind: "languages", languages: [language.skillId] },
      ],
    };

    const edited = applyEdit(bare, edit, offered);

    expect(edited.sections).toEqual([
      // Once, and without the Catégorie the review groups it by.
      {
        kind: "skills",
        skills: [{ skillId: skill.skillId, label: skill.label }],
      },
      { kind: "education", items: [education] },
      { kind: "languages", languages: [language] },
    ]);
  });

  it("une langue ne s'ajoute pas aux Compétences, ni une Compétence aux Langues", async () => {
    const { content } = await draft();
    const bare = { ...content, sections: [] };
    const offered = catalog();
    const edit: CvEdit = {
      ...toEdit("CV", bare),
      sections: [
        { kind: "skills", skills: [offered.languages[0]?.skillId ?? ""] },
        { kind: "languages", languages: [offered.skills[0]?.skillId ?? ""] },
      ],
    };

    expect(applyEdit(bare, edit, offered).sections).toEqual([]);
  });

  it("une modification ne peut pas citer un Fait inconnu", async () => {
    const { edit } = await draft();
    const tampered: CvEdit = {
      ...edit,
      summary: { text: "Profil.", facts: ["experiences/inventee/missions/0"] },
    };

    expect(unknownFacts(tampered, factIndex(corpus()))).toEqual({
      "summary.text": expect.stringContaining(
        "experiences/inventee/missions/0",
      ),
    });
    expect(unknownFacts(edit, factIndex(corpus()))).toEqual({});
  });

  it("refuse une puce vide, un nom ou un intitulé vides", () => {
    const result = cvEditSchema.safeParse({
      name: " ",
      title: "",
      summary: { text: "" },
      sections: [],
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(
      expect.arrayContaining(["name", "title", "summary.text"]),
    );
  });

  it("enregistre le nom et le contenu d'un brouillon rédigé, pas d'un CV en cours de génération", async () => {
    const { id, content } = await draft();
    const edited = { ...content, header: { ...content.header, title: "Revu" } };

    expect(store().saveEdit(id, "Nouveau nom", edited)).toBe(true);
    expect(store().get(id)).toMatchObject({
      name: "Nouveau nom",
      content: { header: { title: "Revu" } },
    });

    const running = store().start(source, "En cours");
    expect(store().saveEdit(running, "Non", edited)).toBe(false);
  });
});
