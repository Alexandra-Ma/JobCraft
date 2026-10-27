import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  isValidSessionToken,
  sessionDurationMs,
} from "@/admin/session-token";

const secret = "secret-de-test";
const now = Date.UTC(2026, 9, 27);

describe("jeton de session du Backoffice", () => {
  it("est valide pendant 7 jours, puis expire", () => {
    const token = createSessionToken(now, secret);

    expect(
      isValidSessionToken(token, now + sessionDurationMs - 1, secret),
    ).toBe(true);
    expect(isValidSessionToken(token, now + sessionDurationMs, secret)).toBe(
      false,
    );
  });

  it("est refusé s'il a été modifié ou signé avec un autre secret", () => {
    const token = createSessionToken(now, secret);
    const [, signature] = token.split(".");
    const extended = `${now + 10 * sessionDurationMs}.${signature}`;

    expect(isValidSessionToken(extended, now, secret)).toBe(false);
    expect(isValidSessionToken(token, now, "un-autre-secret")).toBe(false);
  });

  it("est refusé quand il manque, ou quand aucun secret n'est configuré", () => {
    expect(isValidSessionToken(undefined, now, secret)).toBe(false);
    expect(isValidSessionToken("n'importe quoi", now, secret)).toBe(false);
    expect(
      isValidSessionToken(createSessionToken(now, secret), now, undefined),
    ).toBe(false);
  });
});
