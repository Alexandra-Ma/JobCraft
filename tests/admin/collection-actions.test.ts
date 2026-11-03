import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteEntry, moveEntry, saveEntry } from "@/admin/collection-actions";
import { initialFormState } from "@/admin/form";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { usedByOf } from "@/admin/skill-choices";
import { corpusStore } from "@/corpus/store";

// Hors d'une requête Next : les cookies de la requête, la redirection et le cache sont simulés.
const cookieJar = new Map<string, string>();
const updateTag = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
  }),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("next/cache", () => ({
  updateTag: (tag: string) => updateTag(tag),
  refresh: () => undefined,
}));

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

const experienceFields = {
  id: "freelance",
  visibility: "public",
  "title.fr": "Développeuse freelance",
  "employer.name": "Indépendante",
  "employer.location": "Perpignan",
  "period.start": "2026-11",
  domain: "tech",
  "missions.0.fr": "Sites vitrines pour des artisans",
  "skills.0": "react",
};

const complete = () => corpusStore().readComplete();

const elloha = () => {
  const experience = complete().experiences.find(
    (entry) => entry.id === "elloha",
  );
  if (!experience) throw new Error("Expérience elloha absente des fixtures");
  return experience;
};

/** Les champs du formulaire qui décrivent une Expérience existante. */
const experienceForm = (experience: ReturnType<typeof elloha>) => ({
  visibility: experience.visibility,
  "title.fr": experience.title.fr,
  "employer.name": experience.employer.name,
  "employer.location": experience.employer.location,
  "period.start": experience.period.start,
  domain: experience.domain,
  ...Object.fromEntries(
    experience.missions.map((mission, index) => [
      `missions.${index}.fr`,
      mission.fr,
    ]),
  ),
  ...Object.fromEntries(
    experience.skills.map((skill, index) => [`skills.${index}`, skill]),
  ),
});

describe("Server Actions des collections", () => {
  beforeEach(() => {
    cookieJar.clear();
    updateTag.mockClear();
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("refusent toute écriture sans session", async () => {
    cookieJar.clear();

    await expect(
      saveEntry("experiences", null, initialFormState, form(experienceFields)),
    ).rejects.toThrow("redirect:/admin/connexion");
    await expect(
      deleteEntry("education", "master-droit-europeen"),
    ).rejects.toThrow("redirect:/admin/connexion");
    expect(complete().experiences.map((entry) => entry.id)).not.toContain(
      "freelance",
    );
  });

  it("créent une Expérience, publiée aussitôt, puis reviennent à la liste", async () => {
    await expect(
      saveEntry("experiences", null, initialFormState, form(experienceFields)),
    ).rejects.toThrow("redirect:/admin/experiences");

    expect(corpusStore().readPublic().experiences.at(-1)).toMatchObject({
      id: "freelance",
      title: { fr: "Développeuse freelance" },
      skills: ["react"],
    });
    expect(updateTag).toHaveBeenCalledWith("corpus");
  });

  it("refusent un identifiant déjà pris, sans rien écrire", async () => {
    const state = await saveEntry(
      "experiences",
      null,
      initialFormState,
      form({ ...experienceFields, id: "elloha" }),
    );

    expect(state.errors?.id).toBe("identifiant en double : elloha");
    expect(
      complete().experiences.filter((e) => e.id === "elloha"),
    ).toHaveLength(1);
  });

  it("modifient un élément sans jamais changer son identifiant", async () => {
    const state = await saveEntry(
      "education",
      "master-droit-europeen",
      initialFormState,
      form({
        id: "pirate",
        visibility: "prive",
        "title.fr": "Master de droit européen",
        "school.name": "Université de Perpignan",
        "school.location": "Perpignan",
        year: "2012",
      }),
    );

    expect(state.saved).toBe(true);
    const entry = complete().education.find(
      (e) => e.id === "master-droit-europeen",
    );
    expect(entry).toMatchObject({ year: 2012, visibility: "prive" });
    expect(complete().education.map((e) => e.id)).not.toContain("pirate");
    expect(
      corpusStore()
        .readPublic()
        .education.map((e) => e.id),
    ).not.toContain("master-droit-europeen");
  });

  it("signalent les erreurs du champ fautif et gardent la saisie", async () => {
    const before = elloha().title;
    const fields = {
      ...experienceFields,
      "period.start": "2026-13",
      "missions.0.fr": "",
    };

    const state = await saveEntry(
      "experiences",
      "elloha",
      initialFormState,
      form(fields),
    );

    expect(state.errors).toMatchObject({
      "period.start": "mois au format AAAA-MM",
      missions: "Pas assez d'éléments.",
    });
    expect(state.values).toMatchObject({
      title: { fr: "Développeuse freelance" },
    });
    expect(elloha().title).toEqual(before);
  });

  it("refusent de rendre privée une Expérience qui sert de cadre à un Projet public", async () => {
    const state = await saveEntry(
      "experiences",
      "elloha",
      initialFormState,
      form({ ...experienceForm(elloha()), visibility: "prive" }),
    );

    expect(state.errors?.[""]).toContain(
      "a pour cadre l'Expérience privée elloha",
    );
    expect(elloha().visibility).toBe("public");
  });

  it("refusent de supprimer une Compétence encore citée, en disant par quoi", async () => {
    const state = await deleteEntry("skills", "react");

    expect(state.usages).toContainEqual({
      label: "Projet « Ce site »",
      href: "/admin/projets/ce-site",
    });
    expect(complete().skills.map((skill) => skill.id)).toContain("react");
  });

  it("refusent de supprimer une Catégorie qui contient encore des Compétences", async () => {
    const state = await deleteEntry("skillCategories", "frontend");

    expect(state.usages).toContainEqual({
      label: "Compétence « React »",
      href: "/admin/competences/react",
    });
    expect(complete().skillCategories.map((entry) => entry.id)).toContain(
      "frontend",
    );
  });

  it("suppriment un élément que rien ne cite, et la liste dit lequel", async () => {
    const label = complete().education.find(
      (entry) => entry.id === "titre-pro-developpeur-web",
    )?.title.fr;

    await expect(
      deleteEntry("education", "titre-pro-developpeur-web"),
    ).rejects.toThrow(
      `redirect:/admin/formation?supprime=${encodeURIComponent(label ?? "")}`,
    );

    expect(updateTag).toHaveBeenCalledWith("corpus");

    expect(complete().education.map((e) => e.id)).not.toContain(
      "titre-pro-developpeur-web",
    );
  });

  it("réordonnent une Compétence parmi celles de sa catégorie", async () => {
    const frontend = () =>
      complete()
        .skills.filter((skill) => skill.category === "frontend")
        .map((skill) => skill.id);
    const [first, second, ...rest] = frontend();

    await moveEntry("skills", second ?? "", -1);

    expect(frontend()).toEqual([second, first, ...rest]);
    await moveEntry("skills", second ?? "", -1);
    expect(frontend()).toEqual([second, first, ...rest]);
  });

  it("créent un Projet : cases à cocher, cadre libre et captures", async () => {
    await expect(
      saveEntry(
        "projects",
        null,
        initialFormState,
        form({
          id: "atelier-react",
          visibility: "public",
          "title.fr": "Atelier React",
          "tagline.fr": "Des bénévoles formés à React",
          status: "delivered",
          draft: "true",
          "role.fr": "Formatrice",
          "setting.label.fr": "Bénévolat",
          "context.fr": "Une association",
          "contribution.fr": "Trois ateliers",
          "result.fr": "Douze bénévoles formés",
          "skills.0": "react",
          "screenshots.0.src": "/uploads/0123456789abcdef0123456789abcdef.png",
          "screenshots.0.alt.fr": "L'atelier",
        }),
      ),
    ).rejects.toThrow("redirect:/admin/projets");

    expect(complete().projects.at(-1)).toMatchObject({
      id: "atelier-react",
      draft: true,
      setting: { label: { fr: "Bénévolat" } },
      screenshots: [{ alt: { fr: "L'atelier" } }],
    });
    expect(complete().projects.at(-1)).not.toHaveProperty("featured");
  });

  it("refusent un second Projet phare", async () => {
    const featured = complete().projects.find((project) => project.featured);
    const other = complete().projects.find((project) => !project.featured);
    if (!featured || !other) throw new Error("fixtures sans Projet phare");

    const state = await saveEntry(
      "projects",
      other.id,
      initialFormState,
      form({
        visibility: other.visibility,
        "title.fr": other.title.fr,
        "tagline.fr": other.tagline.fr,
        status: other.status,
        featured: "true",
        "role.fr": other.role.fr,
        "setting.label.fr": "Bénévolat",
        "context.fr": other.context.fr,
        "contribution.fr": other.contribution.fr,
        "result.fr": other.result.fr,
      }),
    );

    expect(state.errors?.[""]).toBe("un seul Projet peut être mis en avant");
  });

  it("créent une Compétence à la volée et la lient dans la même écriture", async () => {
    const before = elloha();
    const state = await saveEntry(
      "experiences",
      "elloha",
      initialFormState,
      form({
        ...experienceForm(before),
        "newSkills.0.label": "Zustand",
        "newSkills.0.category": "frontend",
      }),
    );

    expect(state.saved).toBe(true);
    expect(elloha().skills).toEqual([...before.skills, "zustand"]);
    const skills = complete().skills;
    const zustand = skills.findIndex((skill) => skill.id === "zustand");
    expect(skills[zustand]).toMatchObject({
      label: { fr: "Zustand" },
      category: "frontend",
      visibility: "public",
    });
    // After the last frontend Skill, in the order of the site.
    expect(skills[zustand - 1]?.category).toBe("frontend");
    expect(skills[zustand + 1]?.category).not.toBe("frontend");

    // Put back: unlink, then delete the Skill.
    await saveEntry(
      "experiences",
      "elloha",
      initialFormState,
      form(experienceForm(before)),
    );
    await expect(deleteEntry("skills", "zustand")).rejects.toThrow(
      "redirect:/admin/competences?supprime=Zustand",
    );
  });

  it("refusent de créer une Compétence dont l'identifiant est pris, sans rien écrire", async () => {
    const before = complete();
    const state = await saveEntry(
      "experiences",
      "elloha",
      initialFormState,
      form({
        ...experienceForm(elloha()),
        "employer.location": "Ailleurs",
        "newSkills.0.label": "REACT",
        "newSkills.0.category": "frontend",
      }),
    );

    expect(state.errors).toEqual({
      skills: "La Compétence « REACT » existe déjà (react).",
    });
    expect(state.values).toMatchObject({
      newSkills: [{ label: "REACT", category: "frontend" }],
    });
    expect(complete().skills).toEqual(before.skills);
    expect(elloha()).toEqual(before.experiences.find((e) => e.id === "elloha"));
  });

  it("ne créent pas la Compétence si l'Expérience est refusée", async () => {
    const before = complete().skills;
    const state = await saveEntry(
      "experiences",
      "elloha",
      initialFormState,
      form({
        ...experienceForm(elloha()),
        "period.start": "2025-13",
        "newSkills.0.label": "Zustand",
        "newSkills.0.category": "frontend",
      }),
    );

    expect(state.errors?.["period.start"]).toBeDefined();
    expect(complete().skills).toEqual(before);
  });

  describe("rattacher une Compétence depuis sa page", () => {
    const docker = () => {
      const skill = complete().skills.find((entry) => entry.id === "docker");
      if (!skill) throw new Error("Compétence docker absente des fixtures");
      return skill;
    };
    /** The Skill's form, with the links given (`experiences.elloha`…). */
    const skillForm = (links: string[]) =>
      form({
        "label.fr": docker().label.fr,
        visibility: docker().visibility,
        category: docker().category,
        "usedBy.sent": "1",
        ...Object.fromEntries(links.map((key) => [`usedBy.${key}`, "1"])),
      });
    const currentLinks = () => {
      const { experiences, projects } = usedByOf(complete(), "docker");
      return [
        ...Object.keys(experiences).map((id) => `experiences.${id}`),
        ...Object.keys(projects).map((id) => `projects.${id}`),
      ];
    };

    it("l'ajoutent à la fin des Compétences de l'élément, puis l'en retirent, l'ordre gardé", async () => {
      const before = elloha().skills.filter((skill) => skill !== "docker");
      const others = currentLinks().filter(
        (key) => key !== "experiences.elloha",
      );

      const linked = await saveEntry(
        "skills",
        "docker",
        initialFormState,
        skillForm([...others, "experiences.elloha"]),
      );
      expect(linked.saved).toBe(true);
      expect(elloha().skills).toEqual([...before, "docker"]);
      // The form gets its links back with the saved values.
      expect(linked.values).toMatchObject({
        usedBy: { experiences: { elloha: "1" } },
      });

      await saveEntry("skills", "docker", initialFormState, skillForm(others));
      expect(elloha().skills).toEqual(before);
      expect(currentLinks()).toEqual(others);
    });

    it("refusent un élément disparu, sans rien écrire", async () => {
      const before = complete();

      const state = await saveEntry(
        "skills",
        "docker",
        initialFormState,
        skillForm([...currentLinks(), "experiences.disparue"]),
      );

      expect(state.errors?.usedBy).toContain("disparue");
      expect(complete()).toEqual(before);
    });

    it("ne touchent pas aux rattachements d'un envoi qui ne les porte pas", async () => {
      const links = currentLinks();
      const { "usedBy.sent": _, ...withoutLinks } = Object.fromEntries(
        skillForm([]).entries(),
      );

      await saveEntry(
        "skills",
        "docker",
        initialFormState,
        form(
          Object.fromEntries(
            Object.entries(withoutLinks).flatMap(([name, value]) =>
              typeof value === "string" ? [[name, value]] : [],
            ),
          ),
        ),
      );

      expect(currentLinks()).toEqual(links);
    });

    it("rattachent une Compétence dès sa création", async () => {
      await expect(
        saveEntry(
          "skills",
          null,
          initialFormState,
          form({
            id: "svelte",
            "label.fr": "Svelte",
            visibility: "public",
            category: "frontend",
            "usedBy.sent": "1",
            "usedBy.projects.ce-site": "1",
          }),
        ),
      ).rejects.toThrow("redirect:/admin/competences?cree=Svelte");

      const project = complete().projects.find(
        (entry) => entry.id === "ce-site",
      );
      expect(project?.skills.at(-1)).toBe("svelte");
    });
  });
});
