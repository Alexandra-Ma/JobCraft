import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/admin/rate-limit";

const minute = 60 * 1000;

describe("limite de tentatives", () => {
  it("bloque une adresse après 5 échecs, pendant 15 minutes", () => {
    const limiter = createRateLimiter({ max: 5, windowMs: 15 * minute });
    for (let i = 0; i < 5; i++) limiter.recordFailure("1.2.3.4", i * minute);

    expect(limiter.isBlocked("1.2.3.4", 5 * minute)).toBe(true);
    expect(limiter.isBlocked("5.6.7.8", 5 * minute)).toBe(false);
    expect(limiter.isBlocked("1.2.3.4", 16 * minute)).toBe(false);
  });

  it("repart de zéro après une connexion réussie", () => {
    const limiter = createRateLimiter({ max: 5, windowMs: 15 * minute });
    for (let i = 0; i < 5; i++) limiter.recordFailure("1.2.3.4", 0);

    limiter.reset("1.2.3.4");

    expect(limiter.isBlocked("1.2.3.4", 0)).toBe(false);
  });
});
