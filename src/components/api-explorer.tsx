"use client";

import { useCallback, useEffect, useState } from "react";
import { apiBasePath } from "@/api/openapi";
import { CodeView } from "./code-view";
import { type Rendu, RenduSwitch } from "./rendu-switch";
import { type Exchange, RequestBar } from "./request-bar";

type RouteInfo = { method: "GET"; path: string; summary: string };

type OpenApiDocument = {
  paths: Record<string, { get?: { summary?: string } }>;
};

const defaultRoute = "/profile";

const acceptFor: Record<Rendu, string> = {
  JSON: "application/json",
  YAML: "application/yaml",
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
  const [rendu, setRendu] = useState<Rendu>("JSON");
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    const controller = new AbortController();
    load(selected, acceptFor[rendu], controller.signal);
    return () => controller.abort();
  }, [selected, rendu, load]);

  return (
    <div className="flex flex-1 flex-wrap gap-6 px-10 pt-2 pb-12">
      <nav
        aria-label="Routes"
        className="flex max-w-[300px] flex-[1_1_240px] flex-col gap-1"
      >
        {routes.map((route) => {
          const active = route.path === selected;
          return (
            <button
              key={route.path}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => setSelected(route.path)}
              className={`flex cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left ${
                active ? "bg-accent text-white" : "text-ink hover:bg-neutral"
              }`}
            >
              <span
                className={`rounded-md px-1.5 py-[3px] font-mono text-[10px] font-medium ${
                  active
                    ? "bg-white text-accent"
                    : "bg-neutral text-accent-hover"
                }`}
              >
                {route.method}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="font-mono text-[13px] font-medium">
                  {route.path}
                </span>
                <span
                  className={`text-xs ${active ? "text-accent-faint" : "text-muted"}`}
                >
                  {route.summary}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <main
        aria-label="Aperçu"
        className="flex min-w-0 flex-[999_1_560px] flex-col gap-4"
      >
        {error ? (
          <p role="alert" className="text-muted">
            L'appel a échoué : {error}
          </p>
        ) : null}
        {exchange ? (
          <>
            <RequestBar exchange={exchange} />
            <div className="flex justify-end">
              <RenduSwitch value={rendu} onChange={setRendu} />
            </div>
            <CodeView
              code={prettify(exchange)}
              lang={exchange.contentType.includes("yaml") ? "yaml" : "json"}
            />
          </>
        ) : (
          <p className="text-muted">Appel en cours…</p>
        )}
      </main>
    </div>
  );
}
