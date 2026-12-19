import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteAnnonceAction,
  setAnnonceReasonAction,
  setAnnonceStatusAction,
  updateAnnonceAction,
} from "@/admin/annonce-actions";
import {
  type AnnonceFormState,
  annonceFormAction,
  generateFromSavedAnnonceAction,
} from "@/admin/cv-actions";
import { initialFormState } from "@/admin/form";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { cvStore, openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";

// Outside a Next request: the request's cookies, the redirect and the cache are faked.
const cookieJar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
  }),
}));
vi.mock("next/server", () => ({
  connection: async () => undefined,
  after: () => undefined,
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("next/cache", () => ({ refresh: () => undefined }));

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

/** The review step, as left by « Analyser l'Annonce ». */
const reviewed: AnnonceFormState = {
  step: "review",
  values: {
    text: "",
    url: "",
    plateforme: "",
    extraction: "pasted",
    title: "",
    company: "",
    postedAt: "",
    deadline: "",
    keywords: "",
  },
};

const fields = (changes: Record<string, string> = {}) => ({
  text: "Développeuse React chez Globex. React, TypeScript.",
  title: "Développeuse React",
  company: "Globex",
  url: "",
  plateforme: "LinkedIn",
  postedAt: "",
  keywords: "React, TypeScript",
  ...changes,
});

/** Saves the Annonce; its address, where the action sends to. */
const save = async (
  changes: Record<string, string> = {},
  intent = "save",
): Promise<string | AnnonceFormState> => {
  try {
    return await annonceFormAction(
      reviewed,
      form({ ...fields(changes), intent }),
    );
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("redirect:")) {
      return error.message.slice("redirect:".length);
    }
    throw error;
  }
};

const idIn = (address: string | AnnonceFormState) =>
  typeof address === "string"
    ? Number(/\/admin\/annonces\/(\d+)/.exec(address)?.[1])
    : Number.NaN;

describe("enregistrer une Annonce sans générer", () => {
  beforeEach(() => {
    cookieJar.clear();
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  it("l'enregistre à traiter et ouvre sa fiche, qui le dit", async () => {
    const address = await save({ url: "https://globex.example/jobs/1" });

    expect(address).toMatch(
      /^\/admin\/annonces\/\d+\?cree=D%C3%A9veloppeuse%20React$/,
    );
    expect(annonceStore().get(idIn(address))).toMatchObject({
      status: "a-traiter",
      cvs: [],
      annonce: { company: "Globex", keywords: ["React", "TypeScript"] },
    });
  });

  it("ouvre l'Annonce déjà enregistrée avec le même lien, sans doublon", async () => {
    const first = await save({
      title: "Data analyst",
      url: "https://globex.example/jobs/2",
    });
    const count = annonceStore().list().length;

    const again = await save({
      title: "Data analyst",
      url: "https://globex.example/jobs/2/",
      plateforme: "Indeed",
    });

    expect(again).toBe(`/admin/annonces/${idIn(first)}?deja-enregistree`);
    expect(annonceStore().list()).toHaveLength(count);
  });

  it("prévient pour le même poste sur la même Plateforme, puis enregistre si on confirme", async () => {
    const first = await save({ title: "Lead dev", company: "Initech" });
    const count = annonceStore().list().length;

    const warned = await save({ title: "Lead dev", company: "Initech" });

    expect(warned).toMatchObject({
      step: "review",
      similar: { id: idIn(first), label: "Lead dev · Initech" },
    });
    expect(annonceStore().list()).toHaveLength(count);
    expect(
      idIn(
        await save({ title: "Lead dev", company: "Initech" }, "save-anyway"),
      ),
    ).toBeGreaterThan(idIn(first));
  });

  it("enregistre sans prévenir la même offre vue sur une autre Plateforme", async () => {
    await save({ title: "Product owner", company: "Hooli" });

    const other = await save({
      title: "Product owner",
      company: "Hooli",
      plateforme: "Welcome to the Jungle",
    });

    expect(typeof other).toBe("string");
  });

  it("refuse une Annonce sans poste, à côté du champ", async () => {
    expect(await save({ title: " " })).toMatchObject({
      errors: { title: "Le poste est obligatoire." },
    });
  });
});

describe("corriger une Annonce enregistrée", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  const correct = (id: number, changes: Record<string, string>) =>
    updateAnnonceAction(
      id,
      initialFormState,
      form({
        title: "Développeuse React",
        company: "Globex",
        url: "",
        plateforme: "",
        postedAt: "",
        deadline: "",
        text: "Offre",
        ...changes,
      }),
    );

  it("remplace le texte, aux sauts de ligne du navigateur près, et vide les mots-clés", async () => {
    const id = annonceStore().insert({
      text: "Extrait",
      extraction: "page-text",
      title: "Dev",
      keywords: ["React"],
    });

    const state = await correct(id, { text: "L'offre entière.\r\nSuite." });

    expect(state.saved).toBe(true);
    expect(annonceStore().get(id)?.annonce).toMatchObject({
      text: "L'offre entière.\nSuite.",
      keywords: [],
    });
  });

  it("refuse de vider le texte", async () => {
    const id = annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev",
      keywords: [],
    });

    expect(await correct(id, { text: "  " })).toMatchObject({
      errors: { text: "Le texte de l'Annonce est obligatoire." },
    });
    expect(annonceStore().get(id)?.annonce.text).toBe("Offre");
  });

  it("enregistre les champs corrigés et retire ceux qu'on vide", async () => {
    const id = annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev",
      company: "Globex",
      keywords: [],
    });

    const state = await correct(id, { company: "", plateforme: "indeed" });

    expect(state.saved).toBe(true);
    expect(state.values).toMatchObject({ plateforme: "Indeed" });
    const { annonce } = annonceStore().get(id) ?? {};
    expect(annonce?.title).toBe("Développeuse React");
    expect(annonce?.company).toBeUndefined();
    expect(annonce?.text).toBe("Offre");
  });

  it("enregistre une Date limite saisie à la main, et l'efface", async () => {
    const id = annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev",
      keywords: [],
    });

    expect(await correct(id, { deadline: "2026-12-15" })).toMatchObject({
      saved: true,
    });
    expect(annonceStore().get(id)?.annonce.deadline).toBe("2026-12-15");

    await correct(id, {});
    expect(annonceStore().get(id)?.annonce.deadline).toBeUndefined();
  });

  it("refuse le lien d'une autre Annonce", async () => {
    annonceStore().insert({
      text: "Offre",
      url: "https://globex.example/jobs/9",
      extraction: "pasted",
      title: "Dev",
      keywords: [],
    });
    const id = annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev",
      keywords: [],
    });

    expect(
      await correct(id, { url: "https://globex.example/jobs/9#top" }),
    ).toMatchObject({
      errors: { url: "Ce lien est déjà celui d'une autre Annonce." },
    });
  });
});

describe("trier et supprimer une Annonce", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  const added = () =>
    annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev à trier",
      keywords: [],
    });
  const move = (id: number, status: string) =>
    setAnnonceStatusAction(id, { count: 0 }, form({ status }));

  it("écarte une Annonce et le dit", async () => {
    const id = added();

    expect(await move(id, "ecartee")).toEqual({
      count: 1,
      done: "Annonce écartée : reprenez-la quand vous voudrez.",
    });
    expect(annonceStore().get(id)?.status).toBe("ecartee");
  });

  it("écarte une Annonce avec son Motif, puis le corrige et le retire", async () => {
    const id = added();

    await setAnnonceStatusAction(
      id,
      { count: 0 },
      form({ status: "ecartee", reason: "Trop loin" }),
    );
    expect(annonceStore().get(id)?.statusReason).toBe("Trop loin");

    expect(
      await setAnnonceReasonAction(id, { count: 0 }, form({ reason: "CDD" })),
    ).toEqual({ count: 1, done: "Motif enregistré." });
    expect(annonceStore().get(id)?.statusReason).toBe("CDD");

    expect(
      await setAnnonceReasonAction(id, { count: 1 }, form({ reason: " " })),
    ).toEqual({ count: 2, done: "Motif retiré." });
    expect(annonceStore().get(id)?.statusReason).toBeUndefined();
  });

  it("refuse un Motif de plus de 500 caractères, sans changer le statut", async () => {
    const id = added();

    const state = await setAnnonceStatusAction(
      id,
      { count: 0 },
      form({ status: "ecartee", reason: "x".repeat(501) }),
    );

    expect(state.error).toBe("Un Motif fait 500 caractères au plus.");
    expect(annonceStore().get(id)?.status).toBe("a-traiter");
  });

  it("refuse le Motif d'une Annonce à traiter", async () => {
    const id = added();

    const state = await setAnnonceReasonAction(
      id,
      { count: 0 },
      form({ reason: "Sans objet" }),
    );

    expect(state.error).toMatch(/n'a pas pu être enregistré/);
  });

  it("refuse de la retenir à la main, ou un statut inconnu", async () => {
    const id = added();

    expect((await move(id, "retenue")).error).toMatch(/pas possible/);
    expect((await move(id, "archivee")).error).toMatch(/pas possible/);
    expect(annonceStore().get(id)?.status).toBe("a-traiter");
  });

  it("supprime une Annonce sans CV, puis revient à la liste qui le dit", async () => {
    const id = added();

    await expect(deleteAnnonceAction(id)).rejects.toThrow(
      "redirect:/admin/annonces?supprime=Dev%20%C3%A0%20trier",
    );
    expect(annonceStore().get(id)).toBeUndefined();
  });

  it("refuse de supprimer une Annonce qu'un CV utilise, en disant lequel", async () => {
    const cvId = openCvStore(corpusStore().connection()).start(
      {
        kind: "annonce",
        annonce: {
          text: "Offre",
          extraction: "pasted",
          title: "Dev avec CV",
          keywords: [],
        },
      },
      "CV de l'Annonce",
    );
    const annonce = annonceStore()
      .list()
      .find((row) => row.cvs.some((cv) => cv.id === cvId));
    if (!annonce) throw new Error("No Annonce for the CV.");

    expect(await deleteAnnonceAction(annonce.id)).toEqual({
      usages: [{ label: "CV de l'Annonce", href: `/admin/cv/${cvId}` }],
    });
    expect(annonceStore().get(annonce.id)).toBeDefined();
  });
});

describe("générer un CV pour une Annonce (ticket 04)", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    vi.stubEnv("CV_PROVIDER", "demo");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
  });

  /** The CV the address opens, while it is written. */
  const cvIn = (address: unknown) =>
    typeof address === "string"
      ? cvStore().get(Number(/^\/admin\/cv\/(\d+)$/.exec(address)?.[1]))
      : undefined;

  const generate = async (formData: FormData) => {
    try {
      return await generateFromSavedAnnonceAction({}, formData);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("redirect:")) {
        return error.message.slice("redirect:".length);
      }
      throw error;
    }
  };

  it("depuis une Annonce enregistrée, écrit le CV pour elle, sans la copier", async () => {
    const annonceId = annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Développeuse Elm",
      company: "Umbrella",
      keywords: [],
    });
    const count = annonceStore().list().length;

    const cv = cvIn(await generate(form({ annonce: String(annonceId) })));

    expect(cv).toMatchObject({
      annonceId,
      name: "Umbrella · Développeuse Elm",
    });
    expect(annonceStore().list()).toHaveLength(count);
  });

  /** An Annonce and its Candidature, to send or sent, with this CV or none. */
  const answered = (status: "a-envoyer" | "envoyee", cvId?: number) => {
    const annonceId = annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Développeuse Gleam",
      company: "Tyrell",
      keywords: [],
    });
    const created = candidatureStore().createForAnnonce({
      annonceId,
      ...(cvId === undefined ? {} : { cvId }),
      status,
      ...(status === "envoyee" ? { sentAt: "2026-12-01" } : {}),
    });
    if (!created.ok) throw new Error(created.refusal);
    return { annonceId, id: created.id };
  };
  const frozenCv = () => {
    const id = cvStore().start(
      { kind: "cible", cible: { title: "Dev", keywords: [] } },
      "Un CV figé",
    );
    corpusStore()
      .connection()
      .prepare(
        "UPDATE cvs SET status = 'frozen', generation = 'done' WHERE id = ?",
      )
      .run(id);
    return id;
  };
  const cvOf = (candidatureId: number) =>
    candidatureStore().get(candidatureId)?.cv?.id;

  it("depuis sa Candidature à envoyer, joint le CV dès le lancement, à la place du sien", async () => {
    const other = frozenCv();
    const { annonceId, id } = answered("a-envoyer", other);

    const cv = cvIn(
      await generate(form({ annonce: String(annonceId), from: "candidature" })),
    );

    expect(cv?.generation).toBe("running");
    expect(cvOf(id)).toBe(cv?.id);
    expect(cvStore().get(other)).toBeDefined();
    expect(
      candidatureStore()
        .journal(id)
        .filter((event) => event.type === "cv-changed")
        .map((event) => event.data),
    ).toEqual([{ from: other, to: cv?.id }]);
  });

  it("depuis l'Annonce, ne joint le CV qu'à une Candidature à envoyer sans CV", async () => {
    const empty = answered("a-envoyer");
    const cv = cvIn(await generate(form({ annonce: String(empty.annonceId) })));
    expect(cvOf(empty.id)).toBe(cv?.id);

    const other = frozenCv();
    const full = answered("a-envoyer", other);
    await generate(form({ annonce: String(full.annonceId) }));
    expect(cvOf(full.id)).toBe(other);

    const sent = answered("envoyee");
    await generate(form({ annonce: String(sent.annonceId) }));
    expect(cvOf(sent.id)).toBeUndefined();
  });

  it("depuis une Candidature partie, refuse sans rien écrire", async () => {
    const { annonceId, id } = answered("envoyee");
    const count = cvStore().list().length;

    const refused = await generate(
      form({ annonce: String(annonceId), from: "candidature" }),
    );

    expect(refused).toMatchObject({
      error: expect.stringContaining("son CV ne change plus"),
    });
    expect(cvStore().list()).toHaveLength(count);
    expect(cvOf(id)).toBeUndefined();
  });

  it("refuse une Annonce non retenue ou expirée, et une Annonce inconnue", async () => {
    const annonceId = annonceStore().insert({
      text: "Offre",
      extraction: "pasted",
      title: "Dev",
      keywords: [],
    });
    corpusStore()
      .connection()
      .prepare("UPDATE annonces SET status = 'expiree' WHERE id = ?")
      .run(annonceId);

    expect(await generate(form({ annonce: String(annonceId) }))).toEqual({
      error: "Cette Annonce est expirée : elle n'aura plus de CV.",
    });
    expect(await generate(form({ annonce: "999999" }))).toEqual({
      error: "Choisissez une Annonce enregistrée.",
    });
  });

  it("une nouvelle Annonce au lien déjà connu : prévient, sans rien créer", async () => {
    const first = await save({
      title: "Ops",
      company: "Soylent",
      url: "https://soylent.example/jobs/3",
    });
    const count = annonceStore().list().length;

    const warned = await save(
      { title: "Ops corrigé", url: "https://soylent.example/jobs/3" },
      "generate",
    );

    expect(warned).toMatchObject({
      step: "review",
      known: { id: idIn(first), label: "Ops · Soylent" },
    });
    expect(annonceStore().list()).toHaveLength(count);
  });

  it("puis écrit le CV pour l'Annonce enregistrée, telle quelle ou corrigée", async () => {
    const first = await save({
      title: "Data engineer",
      company: "Soylent",
      url: "https://soylent.example/jobs/4",
    });
    const changes = {
      title: "Data engineer senior",
      company: "Soylent",
      url: "https://soylent.example/jobs/4",
    };

    const asIs = cvIn(await save(changes, "generate-known"));
    expect(asIs?.annonceId).toBe(idIn(first));
    expect(annonceStore().get(idIn(first))?.annonce.title).toBe(
      "Data engineer",
    );

    const corrected = cvIn(await save(changes, "generate-known-corrected"));
    expect(corrected?.annonceId).toBe(idIn(first));
    expect(annonceStore().get(idIn(first))?.annonce.title).toBe(
      "Data engineer senior",
    );
  });

  it("le même poste sur la même Plateforme est signalé, puis généré si on confirme", async () => {
    await save({ title: "SRE", company: "Tyrell" });
    const count = annonceStore().list().length;

    const warned = await save({ title: "SRE", company: "Tyrell" }, "generate");
    expect(warned).toMatchObject({ similar: { label: "SRE · Tyrell" } });
    expect(annonceStore().list()).toHaveLength(count);

    const cv = cvIn(
      await save({ title: "SRE", company: "Tyrell" }, "generate-anyway"),
    );
    expect(cv?.annonceId).toBeDefined();
    expect(annonceStore().list()).toHaveLength(count + 1);
  });
});
