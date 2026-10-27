import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialFormState } from "@/admin/form";
import { saveContact, saveProfile } from "@/admin/profile-contact-actions";
import { createSessionToken, sessionCookie } from "@/admin/session-token";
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
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag) }));

const profileForm = (title: string) => {
  const { profile } = corpusStore().readComplete();
  const data = new FormData();
  data.set("name", profile.name);
  data.set("title.fr", title);
  data.set("location", profile.location);
  data.set("photo.src", profile.photo.src);
  data.set("photo.alt.fr", profile.photo.alt.fr);
  data.set("summary.fr", profile.summary.fr);
  data.set("tagline.fr", profile.tagline.fr);
  return data;
};

describe("Server Actions du Profil et du Contact", () => {
  beforeEach(() => {
    cookieJar.clear();
    updateTag.mockClear();
    vi.stubEnv("SESSION_SECRET", "secret-de-test");
  });

  const logIn = () =>
    cookieJar.set(
      sessionCookie,
      createSessionToken(Date.now(), "secret-de-test"),
    );

  it("refusent une écriture sans session, et rien ne change", async () => {
    const before = corpusStore().readComplete().profile.title;

    await expect(
      saveProfile(initialFormState, profileForm("Piratée")),
    ).rejects.toThrow("redirect:/admin/connexion");
    expect(corpusStore().readComplete().profile.title).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("enregistrent avec une session, puis invalident le cache des pages publiques", async () => {
    logIn();

    const state = await saveProfile(
      initialFormState,
      profileForm("Développeuse full-stack"),
    );

    expect(state).toMatchObject({ submission: 1, saved: true });
    expect(corpusStore().readPublic().profile.title).toEqual({
      fr: "Développeuse full-stack",
    });
    expect(updateTag).toHaveBeenCalledWith("corpus");
  });

  it("renvoient les erreurs par champ et la saisie, sans rien écrire", async () => {
    logIn();
    const data = new FormData();
    data.set("email", "pas-une-adresse");
    data.set("phone", "06 00 00 00 00");

    const state = await saveContact(initialFormState, data);

    expect(state.errors).toMatchObject({ email: "Adresse e-mail invalide." });
    expect(state.values).toEqual({
      links: [],
      email: "pas-une-adresse",
      phone: "06 00 00 00 00",
    });
    expect(corpusStore().readComplete().contact.email).not.toBe(
      "pas-une-adresse",
    );
    expect(updateTag).not.toHaveBeenCalled();
  });
});
