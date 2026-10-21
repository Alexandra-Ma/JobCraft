import { type Rendu, rendus } from "@/components/rendu-switch";
import { type Habillage, habillageUrlKey } from "./habillage";
import type { ParameterValues, RouteInfo } from "./routes";

/**
 * L'état partageable de l'explorateur, dans l'URL du site :
 * `?route=/experiences/elloha&lang=en&rendu=humain`.
 * `route` est le chemin réellement appelé sous `/api/v1` ; les paramètres de requête suivent.
 * `habillage`, quand un lien partagé l'impose, est conservé tant que le visiteur n'en change pas.
 */
export type ViewState = { route: string; values: ParameterValues };

const renduKey = "rendu";
const routeKey = "route";

export function renduFromUrl(search: string): Rendu | null {
  const value = new URLSearchParams(search).get(renduKey)?.toLowerCase();
  return rendus.find((rendu) => rendu.toLowerCase() === value) ?? null;
}

export function hasRouteInUrl(search: string): boolean {
  return new URLSearchParams(search).has(routeKey);
}

function templatePattern(template: string): RegExp {
  const escaped = template
    .split(/\{[^}]+\}/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${escaped.join("([^/]+)")}$`);
}

/** Retrouve la Route et ses paramètres d'après l'URL ; `null` si elle ne correspond à aucune Route. */
export function viewFromUrl(
  search: string,
  routes: RouteInfo[],
): ViewState | null {
  const params = new URLSearchParams(search);
  const concrete = params.get(routeKey);
  if (!concrete) return null;

  for (const route of routes) {
    const match = templatePattern(route.path).exec(concrete);
    if (!match) continue;
    const pathNames = [...route.path.matchAll(/\{([^}]+)\}/g)].map(
      (m) => m[1] ?? "",
    );
    const values: ParameterValues = {};
    pathNames.forEach((name, index) => {
      values[name] = decodeURIComponent(match[index + 1] ?? "");
    });
    for (const parameter of route.parameters) {
      const value = params.get(parameter.name);
      if (parameter.in === "query" && value) values[parameter.name] = value;
    }
    return { route: route.path, values };
  }
  return null;
}

/** La chaîne de requête du site qui décrit la vue courante. */
export function urlFromView(
  route: RouteInfo,
  values: ParameterValues,
  /** Absent en Portfolio, où le Rendu est imposé : c'est alors le Rendu mémorisé qui vaut. */
  rendu: Rendu | null,
  /** L'Habillage d'un lien partagé, conservé tant que le visiteur n'en change pas. */
  habillage: Habillage | null,
): string {
  let concrete = route.path;
  const params = new URLSearchParams();
  for (const parameter of route.parameters) {
    const value = values[parameter.name] ?? "";
    if (parameter.in === "path") {
      concrete = concrete.replace(
        `{${parameter.name}}`,
        encodeURIComponent(value),
      );
    }
  }
  params.set(routeKey, concrete);
  for (const parameter of route.parameters) {
    const value = values[parameter.name] ?? "";
    if (parameter.in === "query" && value) params.set(parameter.name, value);
  }
  if (rendu) params.set(renduKey, rendu.toLowerCase());
  if (habillage) params.set(habillageUrlKey, habillage);
  return `?${params.toString()}`;
}
