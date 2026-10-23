"use client";

import { useEffect, useState } from "react";
import { apiBasePath } from "@/api/openapi";
import type { Lang } from "@/assistant/router";

/** Le chemin d'une Route sous `/api/v1`, dans la langue demandée (le français est la langue par défaut). */
export function withLang(path: string, lang: Lang): string {
  return lang === "en" ? `${path}?lang=en` : path;
}

/** Les appels lancés, partagés : un composant remonté (changement d'Habillage) ne rappelle pas l'API. */
const pending = new Map<string, Promise<unknown>>();
/** Les réponses reçues, lues dès le premier rendu d'un composant qui se monte. */
const received = new Map<string, unknown>();

const cacheKey = (path: string, dataVersion?: string) =>
  `${path}#${dataVersion ?? ""}`;

function load(path: string, dataVersion?: string): Promise<unknown> {
  const key = cacheKey(path, dataVersion);
  let call = pending.get(key);
  if (!call) {
    call = fetch(`${apiBasePath}${path}`, {
      headers: { Accept: "application/json" },
    })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((data) => {
        // Un échec n'est pas retenu : le prochain montage réessaiera.
        if (data === null) pending.delete(key);
        else received.set(key, data);
        return data;
      });
    pending.set(key, call);
  }
  return call;
}

/** Lance l'appel d'une Route à l'avance, pour qu'un composant l'affiche dès son montage. */
export function preloadApi(path: string, dataVersion?: string) {
  load(path, dataVersion);
}

/**
 * La réponse JSON d'une Route, appelée par HTTP comme le reste de l'interface (ADR 0001).
 * `null` tant qu'elle n'est pas arrivée, ou si l'appel échoue. Sans chemin, aucun appel.
 * `dataVersion` relance l'appel.
 */
export function useApi<T>(path: string | null, dataVersion?: string): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    if (path === null) return;
    let current = true;
    load(path, dataVersion).then((response) => {
      if (current) setData(response as T | null);
    });
    return () => {
      current = false;
    };
  }, [path, dataVersion]);

  // Une réponse déjà reçue s'affiche sans attendre l'effet.
  const cached =
    path === null ? undefined : received.get(cacheKey(path, dataVersion));
  return (cached as T | undefined) ?? data;
}
