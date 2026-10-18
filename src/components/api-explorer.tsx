"use client";

import { useCallback, useEffect, useState } from "react";
import { apiBasePath } from "@/api/openapi";
import { readStoredRendu, storeRendu } from "@/lib/rendu-storage";
import { CodeView } from "./code-view";
import { HumanView } from "./human/human-view";
import { type Rendu, RenduSwitch } from "./rendu-switch";
import { type Exchange, RequestBar } from "./request-bar";
import { type RouteInfo, RouteNav } from "./route-nav";

type OpenApiDocument = {
  paths: Record<string, { get?: { summary?: string } }>;
};

const defaultRoute = "/profile";
const defaultRendu: Rendu = "Humain";

const acceptFor: Record<Rendu, string> = {
  JSON: "application/json",
  YAML: "application/yaml",
  // Le Rendu Humain met en forme la réponse JSON.
  Humain: "application/json",
};

/** Liste les Routes appelables telles que les décrit la spec OpenAPI. */
function routesFrom(doc: OpenApiDocument): RouteInfo[] {
  return Object.entries(doc.paths).flatMap(([path, operations]) =>
    operations.get
      ? [
          {
            method: "GET" as const,
            path,
            summary: operations.get.summary ?? "",
          },
        ]
      : [],
  );
}

async function call(
  path: string,
  accept: string,
  signal: AbortSignal,
): Promise<Exchange> {
  const url = new URL(`${apiBasePath}${path}`, window.location.origin).href;
  const start = performance.now();
  const response = await fetch(url, { headers: { Accept: accept }, signal });
  const body = await response.text();
  return {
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
  // `null` tant que le Rendu mémorisé n'a pas été lu, pour n'appeler l'API qu'une fois.
  const [rendu, setRendu] = useState<Rendu | null>(null);
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRendu(readStoredRendu() ?? defaultRendu);
  }, []);

  function chooseRendu(next: Rendu) {
    setRendu(next);
    storeRendu(next);
  }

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

  const load = useCallback(
    (path: string, accept: string, signal: AbortSignal) => {
      setError(null);
      call(path, accept, signal)
        .then(setExchange)
        .catch((reason: unknown) => {
          if (!signal.aborted) setError(String(reason));
        });
    },
    [],
  );

  useEffect(() => {
    if (!rendu) return;
    const controller = new AbortController();
    load(selected, acceptFor[rendu], controller.signal);
    return () => controller.abort();
  }, [selected, rendu, load]);

  return (
    <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-12 sm:px-10 md:flex-row">
      <RouteNav routes={routes} selected={selected} onSelect={setSelected} />

      <main aria-label="Aperçu" className="flex min-w-0 flex-1 flex-col gap-4">
        {error ? (
          <p role="alert" className="text-muted">
            L'appel a échoué : {error}
          </p>
        ) : null}
        {exchange && rendu ? (
          <>
            <RequestBar exchange={exchange} />
            <div className="flex justify-end">
              <RenduSwitch value={rendu} onChange={chooseRendu} />
            </div>
            {rendu === "Humain" ? (
              <HumanView
                route={selected}
                status={exchange.status}
                data={parseJson(exchange.body)}
                raw={prettify(exchange)}
                availableRoutes={routes.map((route) => route.path)}
                navigate={setSelected}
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
