"use client";

import { useCallback, useEffect, useState } from "react";
import { apiBasePath } from "@/api/openapi";
import { readStoredRendu, storeRendu } from "@/lib/rendu-storage";
import {
  initialValues,
  type OpenApiDocument,
  type ParameterValues,
  type RouteInfo,
  requestPath,
  routesFrom,
} from "@/lib/routes";
import { CodeView } from "./code-view";
import { HumanView } from "./human/human-view";
import { ParametersPanel } from "./parameters-panel";
import { type Rendu, RenduSwitch } from "./rendu-switch";
import { type Exchange, RequestBar } from "./request-bar";
import { RouteNav } from "./route-nav";

const defaultRoute = "/profile";
const defaultRendu: Rendu = "Humain";

const acceptFor: Record<Rendu, string> = {
  JSON: "application/json",
  YAML: "application/yaml",
  // Le Rendu Humain met en forme la réponse JSON.
  Humain: "application/json",
};

/** Un échange, rattaché à la Route qui l'a produit (la sélection peut avoir changé depuis). */
type RouteExchange = Exchange & { route: string };

async function call(
  route: string,
  path: string,
  accept: string,
  signal: AbortSignal,
): Promise<RouteExchange> {
  const url = new URL(path, window.location.origin).href;
  const start = performance.now();
  const response = await fetch(url, { headers: { Accept: accept }, signal });
  const body = await response.text();
  return {
    route,
    url,
    accept,
    status: response.status,
    statusText: response.statusText,
    durationMs: performance.now() - start,
    contentType: response.headers.get("Content-Type") ?? "",
    body,
  };
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

function prettify(exchange: Exchange): string {
  if (!exchange.contentType.includes("json")) return exchange.body;
  try {
    return JSON.stringify(JSON.parse(exchange.body), null, 2);
  } catch {
    return exchange.body;
  }
}

export function ApiExplorer() {
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [selected, setSelected] = useState(defaultRoute);
  const [values, setValues] = useState<ParameterValues>({});
  // `null` tant que le Rendu mémorisé n'a pas été lu, pour n'appeler l'API qu'une fois.
  const [rendu, setRendu] = useState<Rendu | null>(null);
  const [exchange, setExchange] = useState<RouteExchange | null>(null);
  const [error, setError] = useState<string | null>(null);

  const route = routes.find((candidate) => candidate.path === selected);
  // Avant le chargement de la spec, seule la Route par défaut (sans paramètre obligatoire) est appelée.
  const path = route ? requestPath(route, values) : `${apiBasePath}${selected}`;

  useEffect(() => {
    setRendu(readStoredRendu() ?? defaultRendu);
  }, []);

  function chooseRendu(next: Rendu) {
    setRendu(next);
    storeRendu(next);
  }

  /** Sélectionne une Route, avec des valeurs de paramètres éventuelles (liens du Rendu Humain). */
  const navigate = useCallback(
    (nextPath: string, nextValues?: ParameterValues) => {
      const nextRoute = routes.find((candidate) => candidate.path === nextPath);
      setSelected(nextPath);
      setValues(nextValues ?? (nextRoute ? initialValues(nextRoute) : {}));
    },
    [routes],
  );

  const changeValue = useCallback((name: string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBasePath}/openapi.json`, { signal: controller.signal })
      .then((response) => response.json() as Promise<OpenApiDocument>)
      .then((doc) => setRoutes(routesFrom(doc)))
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(String(reason));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!rendu) return;
    const controller = new AbortController();
    setError(null);
    call(selected, path, acceptFor[rendu], controller.signal)
      .then(setExchange)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(String(reason));
      });
    return () => controller.abort();
  }, [selected, path, rendu]);

  return (
    <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-12 sm:px-10 md:flex-row print:p-0">
      <RouteNav
        routes={routes}
        selected={selected}
        onSelect={(next) => navigate(next)}
      />

      <main aria-label="Aperçu" className="flex min-w-0 flex-1 flex-col gap-4">
        {error ? (
          <p role="alert" className="text-muted">
            L'appel a échoué : {error}
          </p>
        ) : null}
        {exchange && rendu ? (
          <>
            <RequestBar exchange={exchange} />
            {route ? (
              <ParametersPanel
                parameters={route.parameters}
                values={values}
                onChange={changeValue}
              />
            ) : null}
            <div className="flex justify-end print:hidden">
              <RenduSwitch value={rendu} onChange={chooseRendu} />
            </div>
            {rendu === "Humain" ? (
              <HumanView
                route={exchange.route}
                status={exchange.status}
                data={parseJson(exchange.body)}
                raw={prettify(exchange)}
                availableRoutes={routes.map((candidate) => candidate.path)}
                navigate={navigate}
              />
            ) : (
              <CodeView
                code={prettify(exchange)}
                lang={exchange.contentType.includes("yaml") ? "yaml" : "json"}
              />
            )}
          </>
        ) : (
          <p className="text-muted">Appel en cours…</p>
        )}
      </main>
    </div>
  );
}
