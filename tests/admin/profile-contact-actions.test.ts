import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialFormState } from "@/admin/form";
import { saveProfileAndContact } from "@/admin/profile-contact-actions";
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

/** The Profile and Contact form, as saved, with a new title and e-mail address. */
const form = ({ title, email }: { title?: string; email?: string } = {}) => {
  const { profile, contact } = corpusStore().readComplete();
  const data = new FormData();
  data.set("profile.name", profile.name);
  data.set("profile.title.fr", title ?? profile.title.fr);
  data.set("profile.location", profile.location);
  data.set("profile.photo.src", profile.photo.src);
  data.set("profile.photo.alt.fr", profile.photo.alt.fr);
  data.set("profile.summary.fr", profile.summary.fr);
  data.set("profile.tagline.fr", profile.tagline.fr);
  data.set("contact.email", email ?? contact.email);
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
      saveProfileAndContact(initialFormState, form({ title: "Piratée" })),
    ).rejects.toThrow("redirect:/admin/connexion");
    expect(corpusStore().readComplete().profile.title).toEqual(before);
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("enregistrent avec une session, puis invalident le cache des pages publiques", async () => {
    logIn();

    const state = await saveProfileAndContact(
      initialFormState,
      form({ title: "Développeuse full-stack" }),
    );

    expect(state).toMatchObject({ submission: 1, saved: true });
    expect(corpusStore().readPublic().profile.title).toEqual({
      fr: "Développeuse full-stack",
    });
    expect(updateTag).toHaveBeenCalledWith("corpus");
  });

  it("renvoient les erreurs par champ et la saisie, sans rien écrire, ni le Profil ni le Contact", async () => {
    logIn();
    const before = corpusStore().readComplete();
    const data = form({
      title: "Titre jamais écrit",
      email: "pas-une-adresse",
    });
    data.set("contact.phone", "06 00 00 00 00");

    const state = await saveProfileAndContact(initialFormState, data);

    expect(state.errors).toEqual({
      "contact.email": "Adresse e-mail invalide.",
    });
    expect(state.values).toMatchObject({
      profile: { title: { fr: "Titre jamais écrit" } },
      contact: {
        links: [],
        email: "pas-une-adresse",
        phone: "06 00 00 00 00",
      },
    });
    expect(corpusStore().readComplete().profile).toEqual(before.profile);
    expect(corpusStore().readComplete().contact).toEqual(before.contact);
    expect(updateTag).not.toHaveBeenCalled();
  });
});
