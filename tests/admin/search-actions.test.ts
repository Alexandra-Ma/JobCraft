import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialFormState } from "@/admin/form";
import {
  createSearchAction,
  deleteSearchAction,
  updateSearchAction,
} from "@/admin/search-actions";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
import { annonceStore } from "@/corpus/annonce-store";
import { searchStore } from "@/corpus/search-store";

// Outside a Next request: the request's cookies, the redirect and the cache are faked.
const cookieJar = new Map<string, string>();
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
vi.mock("next/cache", () => ({ refresh: () => undefined }));

const plateformeId = (name: string) => {
  const plateforme = annonceStore()
    .plateformes()
    .find((candidate) => candidate.name === name);
  if (!plateforme) throw new Error(`${name} est une Plateforme de départ.`);
  return String(plateforme.id);
};

/** The form of a Recherche around Perpignan on LinkedIn, with `changes` over it. */
const form = (changes: Record<string, string | undefined> = {}) => {
  const fields: Record<string, string | undefined> = {
    name: "Développeur web",
    keywords: "développeur web",
    "location.kind": "commune",
    "location.label": "Perpignan (66)",
    "location.name": "Perpignan",
    "location.insee": "66136",
    "location.departement": "66",
    radiusKm: "25",
    "contracts.0": "cdi",
    "workModes.2": "remote",
    maxAge: "week",
    excludedWords: "senior,  stage ,",
    excludedCompanies: "",
    "plateformes.0": plateformeId("LinkedIn"),
    ...changes,
  };
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    if (value !== undefined) data.set(name, value);
  }
  return data;
};

const create = (data: FormData) => createSearchAction(initialFormState, data);

describe("les Recherches dans le Backoffice", () => {
  beforeEach(() => {
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );
    for (const search of searchStore().list()) searchStore().remove(search.id);
  });

  it("enregistre une Recherche, puis mène à sa page", async () => {
    await expect(create(form())).rejects.toThrow(
      /^redirect:\/admin\/candidatures\/recherches\/\d+\?cree=D%C3%A9veloppeur%20web$/,
    );
    expect(searchStore().list()).toMatchObject([
      {
        name: "Développeur web",
        criteria: {
          keywords: "développeur web",
          location: { kind: "commune", insee: "66136" },
          radiusKm: 25,
          contracts: ["cdi"],
          workModes: ["remote"],
          maxAge: "week",
          excludedWords: ["senior", "stage"],
          excludedCompanies: [],
        },
        plateformes: [{ name: "LinkedIn" }],
        paused: false,
      },
    ]);
  });

  it("France entière se passe de commune et de rayon", async () => {
    await expect(
      create(
        form({
          "location.kind": "france",
          "location.label": undefined,
          "location.name": undefined,
          "location.insee": undefined,
          "location.departement": undefined,
        }),
      ),
    ).rejects.toThrow(/^redirect:/);
    const [search] = searchStore().list();
    expect(search?.criteria.location).toEqual({ kind: "france" });
    expect(search?.criteria.radiusKm).toBeUndefined();
  });

  it("dit à côté de chaque champ ce qui manque, sans rien enregistrer", async () => {
    const state = await create(
      form({
        name: "",
        keywords: "",
        "location.insee": undefined,
        "plateformes.0": undefined,
      }),
    );

    expect(state.errors).toEqual({
      name: "Champ obligatoire.",
      keywords: "Champ obligatoire.",
      "location.label":
        "Choisissez une commune dans la liste, ou « France entière ».",
      plateformes: "Choisissez au moins une Plateforme.",
    });
    expect(searchStore().list()).toEqual([]);
  });

  it("refuse une Plateforme sans Connecteur", async () => {
    const state = await create(
      form({ "plateformes.0": plateformeId("Indeed") }),
    );

    expect(state.errors?.plateformes).toBeDefined();
    expect(searchStore().list()).toEqual([]);
  });

  it("modifie une Recherche et la met en pause", async () => {
    await expect(create(form())).rejects.toThrow(/^redirect:/);
    const [search] = searchStore().list();
    if (!search) throw new Error("La Recherche est enregistrée.");

    const state = await updateSearchAction(
      search.id,
      initialFormState,
      form({ name: "Dev React", paused: "on" }),
    );

    expect(state).toMatchObject({
      saved: true,
      values: { name: "Dev React", paused: "on" },
    });
    expect(searchStore().get(search.id)).toMatchObject({
      name: "Dev React",
      paused: true,
    });
  });

  it("supprime une Recherche, puis retourne à la liste", async () => {
    await expect(create(form())).rejects.toThrow(/^redirect:/);
    const [search] = searchStore().list();
    if (!search) throw new Error("La Recherche est enregistrée.");

    await expect(deleteSearchAction(search.id)).rejects.toThrow(
      "redirect:/admin/candidatures/recherches?supprime=D%C3%A9veloppeur%20web",
    );
    expect(searchStore().list()).toEqual([]);
  });
});
