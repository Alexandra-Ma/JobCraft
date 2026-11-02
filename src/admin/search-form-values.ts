import { z } from "zod";
import type { SearchInput, SearchRow } from "@/corpus/search-store";
import { contracts, maxAges, workModes } from "@/search/criteria";

/** A list typed on one line, its items separated by commas. */
const listOf = (text: string | undefined) =>
  (text ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

/**
 * The form of a Recherche, as `formToObject` gives it: the criteria at the top level,
 * the exclusions on one line each, the Plateformes by identifier. The visible text of
 * the commune (`location.label`) is only there to be typed in.
 */
export const searchFormSchema = z
  .object({
    // An empty field is left out by `formToObject`: « Champ obligatoire. ».
    name: z.string(),
    keywords: z.string(),
    location: z
      .object({
        kind: z.enum(["commune", "france"]).default("commune"),
        name: z.string().optional(),
        insee: z.string().optional(),
        departement: z.string().optional(),
      })
      .default({ kind: "commune" })
      .refine(
        ({ kind, name, insee, departement }) =>
          kind === "france" || Boolean(name && insee && departement),
        {
          path: ["label"],
          message:
            "Choisissez une commune dans la liste, ou « France entière ».",
        },
      ),
    radiusKm: z.coerce
      .number({ error: "Un nombre de kilomètres." })
      .int("Un nombre entier de kilomètres.")
      .min(0, "Au moins 0 km.")
      .max(200, "Au plus 200 km.")
      .optional(),
    contracts: z.array(z.enum(contracts)).default([]),
    workModes: z.array(z.enum(workModes)).default([]),
    maxAge: z.enum(maxAges).default("day"),
    excludedWords: z.string().optional().transform(listOf),
    excludedCompanies: z.string().optional().transform(listOf),
    plateformes: z
      .array(z.coerce.number().int())
      .default([])
      .refine((ids) => ids.length > 0, "Choisissez au moins une Plateforme."),
    paused: z.literal("on").optional(),
  })
  .transform(
    (values): SearchInput => ({
      name: values.name,
      criteria: {
        keywords: values.keywords,
        location:
          values.location.kind === "france"
            ? { kind: "france" }
            : {
                kind: "commune",
                name: values.location.name ?? "",
                insee: values.location.insee ?? "",
                departement: values.location.departement ?? "",
              },
        // Around a commune only.
        ...(values.location.kind === "commune" && values.radiusKm !== undefined
          ? { radiusKm: values.radiusKm }
          : {}),
        contracts: values.contracts,
        workModes: values.workModes,
        maxAge: values.maxAge,
        excludedWords: values.excludedWords,
        excludedCompanies: values.excludedCompanies,
      },
      plateformeIds: values.plateformes,
      paused: values.paused === "on",
    }),
  );

/** A Recherche as its form shows it. */
export function searchFormValues(search: SearchInput) {
  const { criteria } = search;
  const { location } = criteria;
  return {
    name: search.name,
    keywords: criteria.keywords,
    location:
      location.kind === "france"
        ? { kind: "france" }
        : { ...location, label: `${location.name} (${location.departement})` },
    radiusKm:
      criteria.radiusKm === undefined ? undefined : String(criteria.radiusKm),
    contracts: criteria.contracts,
    workModes: criteria.workModes,
    maxAge: criteria.maxAge,
    excludedWords: criteria.excludedWords.join(", "),
    excludedCompanies: criteria.excludedCompanies.join(", "),
    plateformes: search.plateformeIds.map(String),
    paused: search.paused ? "on" : undefined,
  };
}

/** What is set of a saved Recherche, as its form takes it. */
export const inputOf = (row: SearchRow): SearchInput => ({
  name: row.name,
  criteria: row.criteria,
  plateformeIds: row.plateformes.map((plateforme) => plateforme.id),
  paused: row.paused,
});
