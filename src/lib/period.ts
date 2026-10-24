import type { Lang } from "@/api/lang";

const monthFormats: Record<Lang, Intl.DateTimeFormat> = {
  fr: new Intl.DateTimeFormat("fr-FR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  en: new Intl.DateTimeFormat("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
};

const present: Record<Lang, string> = { fr: "aujourd'hui", en: "present" };

function formatMonth(month: string, lang: Lang): string {
  return monthFormats[lang].format(new Date(`${month}-01T00:00:00Z`));
}

/** « mars 2025 – aujourd'hui », « févr. 2023 – févr. 2025 », « août 2015 ». */
export function formatPeriod(
  period: { start: string; end: string | null },
  lang: Lang = "fr",
) {
  if (period.end === period.start) return formatMonth(period.start, lang);
  const end = period.end ? formatMonth(period.end, lang) : present[lang];
  return `${formatMonth(period.start, lang)} – ${end}`;
}
