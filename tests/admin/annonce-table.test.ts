import { describe, expect, it } from "vitest";
import {
  annonceListQuery,
  annonceNeighbours,
  annonceTableRows,
} from "@/components/admin/annonce-table";
import type { AnnonceRow, AnnonceStatus } from "@/corpus/annonce-store";

/** An Annonce added on that day of November 2026. */
const added = (
  id: number,
  day: number,
  status: AnnonceStatus = "a-traiter",
): AnnonceRow => ({
  id,
  annonce: {
    text: "Offre",
    extraction: "pasted",
    title: `Poste ${id}`,
    keywords: [],
  },
  status,
  statusAt: "2026-11-30T08:00:00.000Z",
  createdAt: `2026-11-${String(day).padStart(2, "0")}T08:00:00.000Z`,
  cvs: [],
  archived: true,
});

const rows = (annonces: AnnonceRow[], foundBy: [number, number][] = []) =>
  annonceTableRows(
    annonces,
    [],
    foundBy.map(([annonceId, searchId]) => ({ annonceId, searchId })),
  );

const idsAround = (
  all: ReturnType<typeof rows>,
  params: Record<string, string>,
  id: number,
) => {
  const { previous, next } = annonceNeighbours(all, params, id);
  return [previous?.id, next?.id];
};

describe("les voisines d'une Annonce dans sa liste", () => {
  const all = rows([added(1, 1), added(2, 2), added(3, 3)]);

  it("suit la liste par défaut, la dernière ajoutée d'abord", () => {
    expect(idsAround(all, {}, 2)).toEqual([3, 1]);
  });

  it("n'a pas de précédente au début, ni de suivante à la fin", () => {
    expect(idsAround(all, {}, 3)).toEqual([undefined, 2]);
    expect(idsAround(all, {}, 1)).toEqual([2, undefined]);
  });

  it("n'a aucune voisine quand elle est seule", () => {
    expect(idsAround(rows([added(1, 1)]), {}, 1)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("suit le tri de l'adresse", () => {
    expect(idsAround(all, { sort: "created", order: "asc" }, 2)).toEqual([
      1, 3,
    ]);
  });

  it("saute les Annonces que le filtre ne montre pas", () => {
    const mixed = rows([added(1, 1), added(2, 2, "ecartee"), added(3, 3)]);

    expect(idsAround(mixed, { badge: "à traiter" }, 3)).toEqual([undefined, 1]);
  });

  it("garde les voisines d'une Annonce sortie du filtre, à son rang dans le tri", () => {
    const mixed = rows([
      added(1, 1),
      added(2, 2, "ecartee"),
      added(3, 3),
      added(4, 4, "expiree"),
    ]);

    // Just set aside under « à traiter »: still between the two it was between.
    expect(idsAround(mixed, { badge: "à traiter" }, 2)).toEqual([3, 1]);
    // Expired, hidden by the default view: before the first one.
    expect(idsAround(mixed, {}, 4)).toEqual([undefined, 3]);
  });

  it("suit l'origine et la recherche de l'adresse", () => {
    const found = rows(
      [added(1, 1), added(2, 2), added(3, 3)],
      [
        [1, 7],
        [3, 7],
      ],
    );

    expect(idsAround(found, { origin: "7" }, 3)).toEqual([undefined, 1]);
    expect(idsAround(found, { q: "poste 2" }, 2)).toEqual([
      undefined,
      undefined,
    ]);
  });
});

describe("la liste gardée dans l'adresse d'une Annonce", () => {
  it("garde le filtre, l'origine, la recherche, le tri et la période, rien d'autre", () => {
    expect(
      annonceListQuery({
        badge: "à traiter",
        origin: "searches",
        q: "react",
        sort: "posted",
        order: "asc",
        period: "month",
        cv: "12",
        envoyee: "",
      }),
    ).toBe(
      "?origin=searches&badge=%C3%A0+traiter&q=react&sort=posted&order=asc&period=month",
    );
  });

  it("est vide pour la liste par défaut", () => {
    expect(annonceListQuery({ cv: "12" })).toBe("");
  });
});
