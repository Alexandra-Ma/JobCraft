import { describe, expect, it } from "vitest";
import { postedAgo } from "@/generator/posted-ago";

// Sunday 1 November 2026, 9:00 in Paris (8:00 UTC, winter time).
const now = new Date("2026-11-01T08:00:00Z");

describe("la date d'une Annonce dite relativement, comme sur LinkedIn", () => {
  it("compte les jours, les semaines et les mois, en anglais", () => {
    expect(postedAgo("Paris · 3 days ago · 120 applicants", now)).toBe(
      "2026-10-29",
    );
    expect(postedAgo("Reposted 2 weeks ago", now)).toBe("2026-10-18");
    expect(postedAgo("1 month ago", now)).toBe("2026-10-01");
    expect(postedAgo("a day ago", now)).toBe("2026-10-31");
  });

  it("et en français", () => {
    expect(postedAgo("Republiée il y a 1 semaine", now)).toBe("2026-10-25");
    expect(postedAgo("il y a 4 jours", now)).toBe("2026-10-28");
    expect(postedAgo("il y a un mois", now)).toBe("2026-10-01");
  });

  it("recule les heures depuis maintenant : 20 heures avant 9 h, c'est la veille", () => {
    expect(postedAgo("5 hours ago", now)).toBe("2026-11-01");
    expect(postedAgo("il y a 20 heures", now)).toBe("2026-10-31");
    expect(postedAgo("30 minutes ago", now)).toBe("2026-11-01");
  });

  it("prend la première expression, et rien sans expression", () => {
    expect(postedAgo("2 days ago … similar jobs: 3 weeks ago", now)).toBe(
      "2026-10-30",
    );
    expect(postedAgo("Développeuse React, CDI, Paris", now)).toBeUndefined();
    expect(postedAgo("5 years of experience", now)).toBeUndefined();
  });
});
