"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyPassword } from "./password";
import { createRateLimiter } from "./rate-limit";
import { createSession, deleteSession } from "./session";
import { loginPath } from "./session-token";

export type LoginState = { error?: string };

const limiterKey = Symbol.for("cv.loginLimiter");

/** 5 échecs par quart d'heure et par adresse, pour tout le processus. */
function loginLimiter() {
  const scope = globalThis as {
    [limiterKey]?: ReturnType<typeof createRateLimiter>;
  };
  scope[limiterKey] ??= createRateLimiter({ max: 5, windowMs: 15 * 60 * 1000 });
  return scope[limiterKey];
}

/** L'adresse du visiteur : le dernier maillon de `X-Forwarded-For`, ajouté par le proxy de l'hébergeur. */
function clientAddress(requestHeaders: Headers): string {
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",").at(-1);
  return forwarded?.trim() || "inconnue";
}

// Connexion et déconnexion sont les deux seules Server Actions sans `requireSession()`.
export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const address = clientAddress(await headers());
  const now = Date.now();
  if (loginLimiter().isBlocked(address, now)) {
    return { error: "Trop de tentatives. Réessayez dans un quart d'heure." };
  }
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash) throw new Error("ADMIN_PASSWORD_HASH n'est pas défini.");
  const password = formData.get("password");
  if (typeof password !== "string" || !(await verifyPassword(password, hash))) {
    loginLimiter().recordFailure(address, now);
    return { error: "Mot de passe incorrect." };
  }
  loginLimiter().reset(address);
  await createSession();
  redirect("/admin");
}

export async function logout() {
  await deleteSession();
  redirect(loginPath);
}
