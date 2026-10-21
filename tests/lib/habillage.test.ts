import { afterEach, describe, expect, it, vi } from "vitest";
import {
  habillageFromUrl,
  habillageStorageKey,
  readStoredHabillage,
  storeHabillage,
} from "@/lib/habillage";
import type { RouteInfo } from "@/lib/routes";
import { urlFromView } from "@/lib/url-state";

describe("habillageFromUrl", () => {
  it("lit l'Habillage d'un lien partagé, sans tenir compte de la casse", () => {
    expect(habillageFromUrl("?habillage=portfolio")).toBe("portfolio");
    expect(habillageFromUrl("?route=/skills&habillage=API")).toBe("api");
  });

  it("ignore une valeur absente ou inconnue", () => {
    expect(habillageFromUrl("")).toBeNull();
    expect(habillageFromUrl("?habillage=humain")).toBeNull();
  });
});

describe("Habillage mémorisé", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubStorage(initial: Record<string, string> = {}) {
    const store = new Map(Object.entries(initial));
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    return store;
  }

  it("relit l'Habillage enregistré", () => {
    const store = stubStorage();
    storeHabillage("portfolio");
    expect(store.get(habillageStorageKey)).toBe("portfolio");
    expect(readStoredHabillage()).toBe("portfolio");
  });

  it("ignore une valeur invalide", () => {
    stubStorage({ [habillageStorageKey]: "json" });
    expect(readStoredHabillage()).toBeNull();
  });

  it("supporte un stockage indisponible", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("bloqué");
      },
      setItem: () => {
        throw new Error("bloqué");
      },
    });
    expect(readStoredHabillage()).toBeNull();
    expect(() => storeHabillage("api")).not.toThrow();
  });
});

describe("urlFromView", () => {
  const route = { path: "/skills", parameters: [] } as unknown as RouteInfo;

  it("conserve l'Habillage d'un lien partagé", () => {
    expect(urlFromView(route, {}, null, "portfolio")).toBe(
      "?route=%2Fskills&habillage=portfolio",
    );
  });

  it("n'ajoute rien quand aucun Habillage n'est imposé", () => {
    expect(urlFromView(route, {}, "JSON", null)).toBe(
      "?route=%2Fskills&rendu=json",
    );
  });
});
