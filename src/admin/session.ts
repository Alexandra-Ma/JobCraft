import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  createSessionToken,
  isValidSessionToken,
  loginPath,
  sessionCookie,
  sessionDurationMs,
} from "./session-token";

export async function createSession() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET n'est pas défini.");
  (await cookies()).set(sessionCookie, createSessionToken(Date.now(), secret), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/admin",
    maxAge: sessionDurationMs / 1000,
  });
}

export async function deleteSession() {
  (await cookies()).delete({ name: sessionCookie, path: "/admin" });
}

export async function hasValidSession(): Promise<boolean> {
  const token = (await cookies()).get(sessionCookie)?.value;
  // L'heure courante n'est lisible qu'au moment de la requête, jamais au prérendu.
  await connection();
  return isValidSessionToken(token, Date.now(), process.env.SESSION_SECRET);
}

/**
 * À appeler en premier dans chaque page et chaque Server Action du Backoffice :
 * une Server Action est appelable directement, la protection des pages ne suffit pas.
 */
export async function requireSession() {
  if (!(await hasValidSession())) redirect(loginPath);
}
