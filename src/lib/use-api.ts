"use client";

import { useEffect, useState } from "react";
import { apiBasePath } from "@/api/openapi";
import type { Lang } from "@/assistant/router";

/** Le chemin d'une Route sous `/api/v1`, dans la langue demandée (le français est la langue par défaut). */
export function withLang(path: string, lang: Lang): string {
  return lang === "en" ? `${path}?lang=en` : path;
}

/**
 * La réponse JSON d'une Route, appelée par HTTP comme le reste de l'interface (ADR 0001).
 * `null` tant qu'elle n'est pas arrivée, ou si l'appel échoue. Sans chemin, aucun appel.
 * `dataVersion` relance l'appel.
 */
export function useApi<T>(path: string | null, dataVersion?: string): T | null {
  const [data, setData] = useState<T | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `dataVersion` relance l'appel quand le Corpus change
  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    fetch(`${apiBasePath}${path}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<T>) : null,
      )
      .then(setData)
      .catch(() => {
        // Sans réponse, l'élément qui en dépend n'est simplement pas affiché.
      });
    return () => controller.abort();
  }, [path, dataVersion]);

  return data;
}
