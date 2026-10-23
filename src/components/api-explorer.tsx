"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiBasePath } from "@/api/openapi";
import { factsToHighlight } from "@/assistant/highlight";
import type { AssistantView, Lang } from "@/assistant/router";
import { track } from "@/lib/analytics";
import { habillageFromUrl, parseHabillage } from "@/lib/habillage";
import { readStoredRendu, storeRendu } from "@/lib/rendu-storage";
import {
  initialValues,
  type OpenApiDocument,
  type ParameterValues,
  type RouteInfo,
  requestPath,
  routesFrom,
} from "@/lib/routes";
import {
  hasRouteInUrl,
  renduFromUrl,
  urlFromView,
  viewFromUrl,
} from "@/lib/url-state";
import { preloadApi, withLang } from "@/lib/use-api";
import { useHabillage } from "@/lib/use-habillage";
import { CodeView } from "./code-view";
import { Gally } from "./gally/gally";
import { HighlightContext } from "./human/fait";
import { HumanView, humanRoutes } from "./human/human-view";
import { ParametersPanel } from "./parameters-panel";
import { LangSwitch } from "./portfolio/lang-switch";
import { PortfolioBanner } from "./portfolio/portfolio-banner";
import { PortfolioNav } from "./portfolio/portfolio-nav";
import { type Rendu, RenduSwitch, rendus } from "./rendu-switch";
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

/**
 * Les Rendus qu'une Route propose : JSON et YAML selon les formats que la spec
 * lui déclare, Humain si elle a un Rendu Humain. Tous, tant que la spec n'est pas chargée.
 */
function availableRendus(route: RouteInfo | undefined): Rendu[] {
  if (!route) return [...rendus];
  return rendus.filter((rendu) =>
    rendu === "Humain"
      ? humanRoutes.has(route.path)
      : route.mediaTypes.includes(acceptFor[rendu]),
  );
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

/** La dernière navigation demandée par Gally : l'appel et la question qui l'ont produit. */
type Assisted = { path: string; view: AssistantView; question: string };

const noHighlight: ReadonlySet<string> = new Set();

/** L'origine du site, connue seulement dans le navigateur. */
function useOrigin(): string {
  const [origin, setOrigin] = useState("http://localhost");
  useEffect(() => setOrigin(window.location.origin), []);
  return origin;
}

export function ApiExplorer({
  dataVersion,
}: {
  /** Change quand le Corpus change, en développement : l'Aperçu rappelle alors l'API. */
  dataVersion?: string;
}) {
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [selected, setSelected] = useState(defaultRoute);
  const [values, setValues] = useState<ParameterValues>({});
  // `null` tant que le Rendu mémorisé n'a pas été lu, pour n'appeler l'API qu'une fois.
  const [rendu, setRendu] = useState<Rendu | null>(null);
  const [exchange, setExchange] = useState<RouteExchange | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Une Route demandée dans l'URL ne se résout qu'une fois la spec chargée.
  const [urlPending, setUrlPending] = useState(true);
  // Comment reporter le prochain changement d'état dans l'historique du navigateur.
  const historyMode = useRef<"push" | "replace" | null>(null);
  const [assisted, setAssisted] = useState<Assisted | null>(null);
  // `null` avant l'hydratation, ou tant que l'écran de choix attend : le Portfolio, derrière lui.
  const chosenHabillage = useHabillage();
  const habillage = chosenHabillage ?? "portfolio";
  const portfolio = habillage === "portfolio";
  // L'Habillage imposé par un lien partagé reste dans l'URL tant que le visiteur n'en change pas.
  const urlHabillage = useRef<ReturnType<typeof habillageFromUrl>>(null);
  const previousHabillage = useRef<typeof chosenHabillage>(null);
  // La langue choisie en Portfolio, appliquée au paramètre `lang` de chaque Route qui l'accepte.
  const [portfolioLang, setPortfolioLang] = useState<Lang>("fr");

  const route = routes.find((candidate) => candidate.path === selected);
  const origin = useOrigin();
  // Le Rendu affiché : Humain en Portfolio, sinon celui choisi, ou JSON si la Route ne le propose pas.
  const options = availableRendus(route);
  const wanted = portfolio ? "Humain" : rendu;
  const shown: Rendu | null =
    rendu &&
    wanted &&
    (options.includes(wanted) ? wanted : (options[0] ?? "JSON"));
  // Avant le chargement de la spec, seule la Route par défaut (sans paramètre obligatoire) est appelée.
  const path = route ? requestPath(route, values) : `${apiBasePath}${selected}`;

  // L'URL prime sur le Rendu mémorisé.
  useEffect(() => {
    urlHabillage.current = habillageFromUrl(window.location.search);
    previousHabillage.current = parseHabillage(
      document.documentElement.dataset.habillage,
    );
    setRendu(
      renduFromUrl(window.location.search) ?? readStoredRendu() ?? defaultRendu,
    );
    setUrlPending(hasRouteInUrl(window.location.search));
  }, []);

  /** Applique la vue décrite par l'URL ; une URL invalide ramène à la vue par défaut. */
  const applyUrl = useCallback((knownRoutes: RouteInfo[]) => {
    const view = viewFromUrl(window.location.search, knownRoutes);
    setSelected(view?.route ?? defaultRoute);
    setValues(view?.values ?? {});
    setPortfolioLang(view?.values.lang === "en" ? "en" : "fr");
    const urlRendu = renduFromUrl(window.location.search);
    if (urlRendu) setRendu(urlRendu);
  }, []);

  useEffect(() => {
    if (!urlPending || routes.length === 0) return;
    applyUrl(routes);
    setUrlPending(false);
  }, [urlPending, routes, applyUrl]);

  // Précédent / Suivant : l'URL redevient la source de la vue.
  useEffect(() => {
    if (routes.length === 0) return;
    const restore = (event: PopStateEvent) => {
      setAssisted(null);
      applyUrl(routes);
      // Le Rendu de l'entrée d'historique, sinon celui de l'URL (déjà appliqué).
      const saved = (event.state as { rendu?: Rendu } | null)?.rendu;
      if (saved) setRendu(saved);
      else if (!renduFromUrl(window.location.search)) {
        setRendu(readStoredRendu() ?? defaultRendu);
      }
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [routes, applyUrl]);

  // L'entrée d'historique de l'arrivée retient son Rendu, sans changer l'URL.
  const arrivalRecorded = useRef(false);
  useEffect(() => {
    if (arrivalRecorded.current || !rendu || urlPending) return;
    arrivalRecorded.current = true;
    window.history.replaceState({ rendu }, "", window.location.href);
  }, [rendu, urlPending]);

  // Changer d'Habillage garde la Route courante ; l'URL ne retient plus celui du lien partagé.
  // `null` est la valeur du rendu serveur, avant l'hydratation : ce n'est pas un choix.
  useEffect(() => {
    if (chosenHabillage === null) return;
    const previous = previousHabillage.current;
    previousHabillage.current = chosenHabillage;
    if (previous === chosenHabillage) return;
    urlHabillage.current = null;
    historyMode.current = "replace";
  }, [chosenHabillage]);

  // Après une action du visiteur, l'URL suit la vue (lien partageable).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `habillage` met l'URL à jour quand il change
  useEffect(() => {
    const mode = historyMode.current;
    if (!mode || !route || !rendu || !shown) return;
    historyMode.current = null;
    // En Portfolio, le Rendu est imposé : l'URL ne le retient pas, pour rendre le Rendu mémorisé.
    const url = urlFromView(
      route,
      values,
      portfolio ? null : shown,
      urlHabillage.current,
    );
    if (mode === "push") window.history.pushState({ rendu }, "", url);
    else window.history.replaceState({ rendu }, "", url);
  }, [route, values, rendu, shown, habillage, portfolio]);

  // En Portfolio, une Route sans Rendu Humain ramène au profil.
  // Déclaré après l'effet d'URL, qui reportera la nouvelle Route au rendu suivant.
  const hasHuman = options.includes("Humain");
  useEffect(() => {
    if (!portfolio || !route || hasHuman) return;
    historyMode.current = "replace";
    setSelected(defaultRoute);
    setValues({});
  }, [portfolio, route, hasHuman]);

  function chooseRendu(next: Rendu) {
    historyMode.current = "push";
    setRendu(next);
    storeRendu(next);
    track("Rendu choisi", { rendu: next });
  }

  /** Sélectionne une Route, avec des valeurs de paramètres éventuelles (liens du Rendu Humain). */
  const navigate = useCallback(
    (nextPath: string, nextValues?: ParameterValues) => {
      const nextRoute = routes.find((candidate) => candidate.path === nextPath);
      historyMode.current = "push";
      setAssisted(null);
      setSelected(nextPath);
      track("Route consultée", { route: nextPath });
      const values = nextValues ?? (nextRoute ? initialValues(nextRoute) : {});
      // En Portfolio, la langue choisie part dès le premier appel (sans appel en français d'abord).
      const acceptsLang = nextRoute?.parameters.some((p) => p.name === "lang");
      if (portfolio && portfolioLang === "en" && acceptsLang && !values.lang) {
        setValues({ ...values, lang: "en" });
      } else {
        setValues(values);
      }
    },
    [routes, portfolio, portfolioLang],
  );

  const changeValue = useCallback((name: string, value: string) => {
    historyMode.current = "replace";
    setAssisted(null);
    setValues((current) => ({ ...current, [name]: value }));
  }, []);

  // En Portfolio, chaque Route qui accepte `lang` est appelée dans la langue choisie.
  const acceptsLang = route?.parameters.some((p) => p.name === "lang") ?? false;
  useEffect(() => {
    if (!portfolio || !acceptsLang) return;
    const current = values.lang === "en" ? "en" : "fr";
    if (current === portfolioLang) return;
    historyMode.current = "replace";
    setValues(({ lang: _, ...rest }) =>
      portfolioLang === "en" ? { ...rest, lang: "en" } : rest,
    );
  }, [portfolio, acceptsLang, values.lang, portfolioLang]);

  function chooseLang(next: Lang) {
    setPortfolioLang(next);
    track("Langue choisie", { lang: next });
  }

  // En API, la bannière du Portfolio est préparée : passer au Portfolio l'affiche aussitôt remplie.
  useEffect(() => {
    if (!portfolio)
      preloadApi(withLang("/profile", portfolioLang), dataVersion);
  }, [portfolio, portfolioLang, dataVersion]);

  // Le sélecteur de langue s'affiche dans l'en-tête, à côté du switch d'Habillage.
  const [langSlot, setLangSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setLangSlot(document.getElementById("header-lang")), []);

  /** Gally fait naviguer l'Aperçu ; renvoie l'appel effectué. */
  const navigateFromAssistant = useCallback(
    (view: AssistantView, lang: Lang, question: string) => {
      const target = routes.find((candidate) => candidate.path === view.route);
      const nextValues = { ...view.values };
      const acceptsLang = target?.parameters.some((p) => p.name === "lang");
      if (lang === "en" && acceptsLang) nextValues.lang = "en";
      // En Portfolio, une question posée dans une langue fait passer le site dans cette langue.
      if (acceptsLang) setPortfolioLang(lang);
      navigate(view.route, nextValues);
      const nextPath = target
        ? requestPath(target, nextValues)
        : `${apiBasePath}${view.route}`;
      setAssisted({ path: nextPath, view, question });
      return nextPath;
    },
    [routes, navigate],
  );

  // Les Faits à surligner se lisent dans la vraie réponse, une fois celle-ci arrivée.
  const highlighted = useMemo(() => {
    if (
      !assisted ||
      !exchange ||
      shown !== "Humain" ||
      exchange.status >= 400
    ) {
      return noHighlight;
    }
    if (exchange.url !== new URL(assisted.path, origin).href)
      return noHighlight;
    const data = parseJson(exchange.body);
    if (data === null) return noHighlight;
    return new Set(factsToHighlight(assisted.view, data, assisted.question));
  }, [assisted, exchange, shown, origin]);

  // Le premier Fait surligné vient à l'écran.
  const highlightKey = [...highlighted].join(" ");
  useEffect(() => {
    if (!highlightKey) return;
    const frame = requestAnimationFrame(() => {
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      document.querySelector("[data-surligne]")?.scrollIntoView({
        block: "center",
        behavior: reduced ? "auto" : "smooth",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [highlightKey]);

  const goToFact = useCallback(() => {
    const fact = document.querySelector<HTMLElement>("[data-surligne]");
    fact?.focus();
    fact?.scrollIntoView({ block: "center" });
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: `dataVersion` relance l'appel quand le Corpus change
  useEffect(() => {
    if (!shown || urlPending) return;
    const controller = new AbortController();
    setError(null);
    call(selected, path, acceptFor[shown], controller.signal)
      .then(setExchange)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(String(reason));
      });
    return () => controller.abort();
  }, [selected, path, shown, urlPending, dataVersion]);

  return (
    <div
      className={`flex flex-1 flex-col pb-12 print:p-0 ${
        portfolio ? "" : "gap-6 px-4 pt-2 sm:px-10 md:flex-row"
      }`}
    >
      {portfolio ? (
        <>
          {langSlot
            ? createPortal(
                <LangSwitch value={portfolioLang} onChange={chooseLang} />,
                langSlot,
              )
            : null}
          <PortfolioBanner
            dataVersion={dataVersion}
            lang={portfolioLang}
            onContact={() => navigate("/contact")}
            onResume={() => navigate("/resume")}
          />
          <PortfolioNav
            route={selected}
            lang={portfolioLang}
            onSelect={(next) => navigate(next)}
          />
        </>
      ) : (
        <RouteNav
          routes={routes}
          selected={selected}
          onSelect={(next) => navigate(next)}
        />
      )}

      <main
        id="apercu"
        tabIndex={-1}
        aria-label="Aperçu"
        aria-busy={!exchange || exchange.url !== new URL(path, origin).href}
        className={`flex min-w-0 flex-1 flex-col gap-4 focus:outline-none ${
          portfolio
            ? // Au moins un écran de haut, sans ancrage du défilement : changer de page ne fait pas sauter la vue.
              "mx-auto min-h-dvh w-full max-w-[1180px] px-4 pt-10 [overflow-anchor:none] sm:px-10 sm:pt-14 print:min-h-0 print:px-0 print:pt-0"
            : ""
        }`}
      >
        {/* Annonce chaque nouvelle réponse aux lecteurs d'écran. */}
        <output className="sr-only">
          {exchange
            ? `Réponse ${exchange.status} ${exchange.statusText} de ${exchange.route}`
            : ""}
        </output>
        {error ? (
          <p role="alert" className="text-muted">
            L'appel a échoué : {error}
          </p>
        ) : null}
        {/* Une réponse obtenue dans un autre format que le Rendu courant n'est pas affichée. */}
        {exchange && shown && exchange.accept === acceptFor[shown] ? (
          <>
            {portfolio ? null : (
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
                  <RenduSwitch
                    value={shown}
                    options={options}
                    onChange={chooseRendu}
                  />
                </div>
              </>
            )}
            {shown === "Humain" ? (
              <HighlightContext value={highlighted}>
                <HumanView
                  route={exchange.route}
                  status={exchange.status}
                  data={parseJson(exchange.body)}
                  raw={prettify(exchange)}
                  availableRoutes={routes.map((candidate) => candidate.path)}
                  navigate={navigate}
                  portfolio={portfolio}
                  lang={portfolioLang}
                />
              </HighlightContext>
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

      <Gally
        navigate={navigateFromAssistant}
        highlightCount={highlighted.size}
        showsHuman={shown === "Humain"}
        onShowHuman={() => chooseRendu("Humain")}
        onGoToFact={goToFact}
      />
    </div>
  );
}
