import { createHmac, timingSafeEqual } from "node:crypto";

export const sessionCookie = "cv_admin_session";
export const loginPath = "/admin/connexion";

/** Durée d'une session du Backoffice : 7 jours. */
export const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;

const sign = (expiresAt: number, secret: string) =>
  createHmac("sha256", secret)
    .update(`session:${expiresAt}`)
    .digest("base64url");

/**
 * Un jeton de session : sa date d'expiration et sa signature. Une seule utilisatrice,
 * donc rien d'autre à y mettre ; changer `SESSION_SECRET` déconnecte partout.
 */
export function createSessionToken(now: number, secret: string): string {
  const expiresAt = now + sessionDurationMs;
  return `${expiresAt}.${sign(expiresAt, secret)}`;
}

export function isValidSessionToken(
  token: string | undefined,
  now: number,
  secret: string | undefined,
): boolean {
  if (!token || !secret) return false;
  const [expiry, signature] = token.split(".");
  const expiresAt = Number(expiry);
  if (!signature || !Number.isInteger(expiresAt) || expiresAt <= now)
    return false;
  const expected = Buffer.from(sign(expiresAt, secret));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
