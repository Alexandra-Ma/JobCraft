import { z } from "zod";

/** The contracts a Recherche can ask for, whatever the Plateforme calls them. */
export const contracts = [
  "cdi",
  "cdd",
  "freelance",
  "alternance",
  "stage",
  "interim",
] as const;

export type Contract = (typeof contracts)[number];

/** The contracts an offer can say: ours, or another one (VIE, portage…). */
export const offerContracts = [...contracts, "other"] as const;

export type OfferContract = (typeof offerContracts)[number];

export const contractLabels: Record<Contract, string> = {
  cdi: "CDI",
  cdd: "CDD",
  freelance: "Freelance",
  alternance: "Alternance",
  stage: "Stage",
  interim: "Intérim",
};

/** Where the work is done. */
export const workModes = ["on-site", "hybrid", "remote"] as const;

export type WorkMode = (typeof workModes)[number];

export const workModeLabels: Record<WorkMode, string> = {
  "on-site": "Sur site",
  hybrid: "Hybride",
  remote: "Télétravail",
};

/** How old an offer can be: a day by default, the search running every morning. */
export const maxAges = ["day", "week", "month"] as const;

export type MaxAge = (typeof maxAges)[number];

export const maxAgeLabels: Record<MaxAge, string> = {
  day: "24 heures",
  week: "7 jours",
  month: "30 jours",
};

/**
 * Where a Recherche looks: a commune of the official list (its INSEE code is what
 * France Travail wants), or the whole of France, for remote work.
 */
export const locationSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("commune"),
    name: z.string().trim().min(1),
    insee: z.string().regex(/^(\d{5}|2[AB]\d{3})$/),
    departement: z.string().regex(/^(\d{2,3}|2[AB])$/),
  }),
  z.object({ kind: z.literal("france") }),
]);

export type SearchLocation = z.infer<typeof locationSchema>;

/** The criteria of a Recherche, the same for every Plateforme. */
export const criteriaSchema = z.object({
  keywords: z.string().trim().min(1),
  location: locationSchema,
  /** Around the commune; nothing for the whole of France. */
  radiusKm: z.number().int().min(0).max(200).optional(),
  /** None ticked: every contract. */
  contracts: z.array(z.enum(contracts)).default([]),
  /** None ticked: every way of working. */
  workModes: z.array(z.enum(workModes)).default([]),
  maxAge: z.enum(maxAges).default("day"),
  excludedWords: z.array(z.string().trim().min(1)).default([]),
  excludedCompanies: z.array(z.string().trim().min(1)).default([]),
});

export type Criteria = z.infer<typeof criteriaSchema>;

/** Where a Recherche looks, in words. */
export const locationLabel = (location: SearchLocation, radiusKm?: number) =>
  location.kind === "france"
    ? "France entière"
    : `${location.name} (${location.departement})${radiusKm ? `, ${radiusKm} km` : ""}`;
