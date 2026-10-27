"use client";

import { Send, X } from "lucide-react";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { apiBasePath } from "@/api/openapi";
import {
  answerUnrouted,
  type CompletAnswer,
  prepareTriage,
  type TriageSetup,
} from "@/assistant/complet";
import { createEngine, type Engine } from "@/assistant/engine";
import {
  buildLexicon,
  type Lexicon,
  type LexiconSources,
} from "@/assistant/lexicon";
import {
  type Capabilities,
  type Mode,
  modelFor,
  readCapabilities,
  readStoredMode,
  recommendMode,
  storeMode,
} from "@/assistant/mode";
import {
  type AssistantView,
  type Lang,
  routeQuestion,
} from "@/assistant/router";
import { answerFor, texts } from "@/assistant/texts";
import { triageCatalog } from "@/assistant/triage";
import { track } from "@/lib/analytics";
import { type OpenApiDocument, routesFrom } from "@/lib/routes";
import { GallySprite, type GallyState } from "./gally-sprite";

/** Une question posée à Gally et ce qu'elle a répondu. */
type Turn = {
  id: number;
  question: string;
  lang: Lang;
  /**
   * `cv` : une navigation ; `fixe` : un texte fixe suivi d'exemples ;
   * `refus` : un texte fixe et le lien vers Contact ; `papotage` : la parole libre de Gally.
   */
  kind: "cv" | "fixe" | "refus" | "papotage";
  answer: string;
  /** L'appel effectué, s'il y en a eu un. */
  call: string | null;
};

/** Ce que Gally annonce hors d'une réponse, à propos du Mode Complet. */
type Notice = "loaded" | "fallback" | "deleted";

/** Ce que Gally demande à l'explorateur. */
export type GallyNavigate = (
  view: AssistantView,
  lang: Lang,
  question: string,
) => string;

const getJson = <T,>(path: string) =>
  fetch(`${apiBasePath}${path}`, {
    headers: { Accept: "application/json" },
  }).then((response) => {
    if (!response.ok) throw new Error(`${path} : ${response.status}`);
    return response.json() as Promise<T>;
  });

/** Les réponses de l'API dont Gally tire ce qu'elle sait, comme n'importe quel client. */
async function loadSources(): Promise<LexiconSources> {
  const [skills, skillsEn, experiences, projects] = await Promise.all([
    getJson<LexiconSources["skills"]>("/skills"),
    getJson<LexiconSources["skillsEn"]>("/skills?lang=en"),
    getJson<LexiconSources["experiences"]>("/experiences"),
    getJson<LexiconSources["projects"]>("/projects"),
  ]);
  return { skills, skillsEn, experiences, projects };
}

/** Le tri du Mode Complet, construit depuis la spec OpenAPI et les listes de l'API. */
async function loadTriage(sources: LexiconSources): Promise<TriageSetup> {
  const doc = await getJson<OpenApiDocument>("/openapi.json");
  return prepareTriage(triageCatalog(routesFrom(doc), sources));
}

const contactView: AssistantView = { route: "/contact", values: {} };

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isSmallScreen = () => window.matchMedia("(max-width: 767px)").matches;

/**
 * Gally, l'Assistant. Le code route la question, l'Aperçu navigue, et Gally ne dit
 * que des textes fixes. En Mode Complet, un modèle local trie en plus les questions
 * que le code n'a pas routées, et papote.
 */
export function Gally({
  navigate,
  highlightCount,
  showsHuman,
  onShowHuman,
  onGoToFact,
}: {
  navigate: GallyNavigate;
  highlightCount: number;
  showsHuman: boolean;
  onShowHuman: () => void;
  onGoToFact: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [state, setState] = useState<GallyState>("endormie");
  const [sources, setSources] = useState<LexiconSources | null>(null);
  const [lexicon, setLexicon] = useState<Lexicon | null>(null);
  const [wakeFailed, setWakeFailed] = useState(false);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [mode, setMode] = useState<Mode>("simple");
  // La progression du chargement du Mode Complet, de 0 à 1 ; `null` hors chargement.
  const [progress, setProgress] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Ce que la région `aria-live` annonce : la dernière réponse ou le dernier avis.
  const [announcement, setAnnouncement] = useState("");
  const engine = useRef<Engine | null>(null);
  const triage = useRef<TriageSetup | null>(null);
  const proposed = useRef(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  // Une question posée pendant que Gally se réveille attend son Lexique.
  const [waiting, setWaiting] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(0);
  const dialogId = useId();
  const titleId = useId();

  const last = turns.at(-1);

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Le Lexique n'est chargé qu'au premier réveil de Gally.
  useEffect(() => {
    if (!open || lexicon) return;
    let cancelled = false;
    setWakeFailed(false);
    loadSources()
      .then((loaded) => {
        if (cancelled) return;
        setSources(loaded);
        setLexicon(buildLexicon(loaded));
      })
      .catch(() => !cancelled && setWakeFailed(true));
    return () => {
      cancelled = true;
    };
  }, [open, lexicon]);

  // Les capacités de la machine sont lues au premier réveil, sans rien télécharger.
  useEffect(() => {
    if (!open || capabilities) return;
    let cancelled = false;
    readCapabilities().then((read) => !cancelled && setCapabilities(read));
    return () => {
      cancelled = true;
    };
  }, [open, capabilities]);

  useEffect(
    () => () => {
      engine.current?.unload();
    },
    [],
  );

  const t = texts[last?.lang ?? "fr"];
  const loading = progress !== null;
  const offered =
    mode === "simple" && !loading && capabilities?.adapter != null;
  const recommended = capabilities ? recommendMode(capabilities) : "simple";

  useEffect(() => {
    if (!offered || proposed.current) return;
    proposed.current = true;
    track("gally-complet-propose", { recommande: recommended });
  }, [offered, recommended]);

  function announce(next: Notice) {
    setNotice(next);
    setAnnouncement(t[next]);
  }

  async function activate(adapter: NonNullable<Capabilities["adapter"]>) {
    if (!sources || loading) return;
    track("gally-complet-active", { recommande: recommended });
    setNotice(null);
    setProgress(0);
    const start = performance.now();
    const started = createEngine(modelFor(adapter));
    engine.current = started;
    try {
      const [setup] = await Promise.all([
        loadTriage(sources),
        started.load((fraction) => setProgress(fraction)),
      ]);
      triage.current = setup;
      setMode("complet");
      storeMode("complet");
      track("gally-complet-charge", {
        duree: `${Math.round((performance.now() - start) / 1000)}`,
      });
      announce("loaded");
    } catch {
      fallBack();
    } finally {
      setProgress(null);
    }
  }

  /** Le Mode Complet a échoué : Gally revient d'elle-même au Mode Simple. */
  function fallBack() {
    track("gally-complet-echec");
    engine.current?.unload();
    engine.current = null;
    setMode("simple");
    storeMode("simple");
    announce("fallback");
  }

  async function deleteModel() {
    const current =
      engine.current ??
      (capabilities?.adapter
        ? createEngine(modelFor(capabilities.adapter))
        : null);
    engine.current = null;
    setMode("simple");
    storeMode("simple");
    await current?.unload();
    await current?.clearCache().catch(() => {});
    track("gally-modele-supprime");
    announce("deleted");
  }

  // Un visiteur qui avait choisi le Mode Complet le retrouve, chargé depuis le cache.
  const restore = useEffectEvent(
    (adapter: NonNullable<Capabilities["adapter"]>) => activate(adapter),
  );
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || !sources || !capabilities) return;
    restored.current = true;
    if (capabilities.adapter && readStoredMode() === "complet") {
      restore(capabilities.adapter);
    }
  }, [sources, capabilities]);

  useEffect(() => {
    if (open && !collapsed) input.current?.focus();
  }, [open, collapsed]);

  function show() {
    setOpen(true);
    setCollapsed(false);
    if (state === "endormie") setState("reveil");
  }

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function ask(text: string) {
    const asked = text.trim();
    if (!asked) return;
    setQuestion("");
    if (!lexicon) {
      setWaiting(asked);
      setState("reflechit");
      return;
    }
    answer(asked, lexicon);
  }

  const answerWaiting = useEffectEvent((asked: string, loaded: Lexicon) =>
    answer(asked, loaded),
  );
  useEffect(() => {
    if (!lexicon || !waiting) return;
    setWaiting(null);
    answerWaiting(waiting, lexicon);
  }, [lexicon, waiting]);

  function answer(asked: string, lexicon: Lexicon) {
    const { lang, entities, view } = routeQuestion(asked, lexicon);
    const turn = (kind: Turn["kind"], text: string, call: string | null) => ({
      id: nextId.current++,
      question: asked,
      lang,
      kind,
      answer: text,
      call,
    });
    const setup = triage.current;
    const model = engine.current;

    if (view || mode !== "complet" || !setup || !model) {
      track("gally-question", {
        mode,
        issue: view ? "routee-code" : "non-routee",
      });
      // Gally réfléchit un instant, puis répond ; sans animation, elle répond tout de suite.
      const pause = prefersReducedMotion() ? 0 : 450;
      setState("reflechit");
      later(pause, () =>
        view
          ? reveal(
              turn(
                "cv",
                answerFor(view, entities, lang),
                navigate(view, lang, asked),
              ),
              "repond",
            )
          : reveal(turn("fixe", texts[lang].unrouted, null), "perplexe"),
      );
      return;
    }

    // Le code n'a pas trouvé de Route : le modèle trie la question.
    setState("reflechit");
    answerUnrouted(model, setup, asked, lang)
      .then((result) => {
        track("gally-question", { mode, issue: issueOf(result) });
        const t = texts[lang];
        switch (result.kind) {
          case "cv":
            return reveal(
              turn(
                "cv",
                answerFor(result.view, entities, lang),
                navigate(result.view, lang, asked),
              ),
              "repond",
            );
          case "absent":
            return reveal(
              turn("cv", t.absent, navigate(result.view, lang, asked)),
              "repond",
            );
          case "refus":
            return reveal(turn("refus", t.refusal, null), "refus");
          case "papotage":
            if (result.text === null) {
              track("gally-papotage-rejete");
              return reveal(turn("fixe", t.papotageRejected, null), "repond");
            }
            return reveal(turn("papotage", result.text, null), "repond");
          case "invalide":
            return reveal(turn("fixe", t.unrouted, null), "perplexe");
        }
      })
      .catch(() => {
        // Le modèle a lâché en route (perte du périphérique) : retour au Mode Simple.
        fallBack();
        reveal(turn("fixe", texts[lang].unrouted, null), "perplexe");
      });
  }

  function reveal(turn: Turn, next: GallyState) {
    setTurns((current) => [...current.slice(-4), turn]);
    setAnnouncement(turn.answer);
    setState(next);
    // Sur un petit écran, la fenêtre se replie pour laisser voir l'Aperçu.
    if (turn.call && isSmallScreen()) setCollapsed(true);
    later(next === "repond" ? 2200 : 3500, () => setState("veille"));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    ask(question);
  }

  const examples = texts[last?.lang ?? "fr"].examples;

  return (
    <div className="print:hidden">
      {open ? (
        <section
          id={dialogId}
          role="dialog"
          aria-labelledby={titleId}
          onKeyDown={(event) => {
            if (event.key === "Escape") close();
          }}
          className={`fixed z-50 flex flex-col gap-3 bg-surface p-4 shadow-[0_0_0_1px_var(--line),0_12px_40px_rgb(11_27_51/0.18)] max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-3xl md:right-4 md:bottom-[136px] md:w-[380px] md:rounded-3xl ${collapsed ? "" : "max-md:max-h-[75dvh]"}`}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="m-0 text-base font-semibold">
              Gally{" "}
              <span className="ml-1 rounded-full bg-neutral px-2 py-0.5 align-middle font-mono text-xs font-normal text-badge-ink">
                {mode === "complet" ? t.modeComplet : t.mode}
              </span>
            </h2>
            <button
              type="button"
              onClick={close}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-muted hover:text-ink"
            >
              <X aria-hidden="true" size={20} />
              <span className="sr-only">{t.close}</span>
            </button>
          </div>

          {collapsed ? (
            <div className="flex items-center justify-between gap-3">
              <p className="m-0 line-clamp-2 text-sm text-body">
                {last?.answer}
              </p>
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="shrink-0 cursor-pointer rounded-full bg-neutral px-3 py-2 text-sm font-medium text-ink"
              >
                {t.expand}
              </button>
            </div>
          ) : (
            <>
              <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
                {turns.length === 0 ? (
                  <p className="m-0 rounded-2xl bg-page p-3 text-sm leading-relaxed text-body">
                    {wakeFailed
                      ? t.wakeFailed
                      : lexicon
                        ? t.greeting
                        : t.waking}
                  </p>
                ) : null}
                {turns.map((turn) => (
                  <div key={turn.id} className="flex flex-col gap-2">
                    <p className="m-0 self-end rounded-2xl bg-accent px-3 py-2 text-sm text-on-accent">
                      {turn.question}
                    </p>
                    <div
                      className={`flex flex-col gap-2 rounded-2xl p-3 text-sm leading-relaxed text-body ${turn.kind === "papotage" ? "border-2 border-dashed border-line bg-surface" : "bg-page"}`}
                    >
                      {turn.kind === "papotage" ? (
                        <p className="m-0 text-xs font-medium text-muted">
                          {texts[turn.lang].papotageMention}
                        </p>
                      ) : null}
                      <p className="m-0">{turn.answer}</p>
                      {turn.kind === "papotage" ? (
                        <p className="m-0">{texts[turn.lang].backToCv}</p>
                      ) : null}
                      {turn.kind === "refus" ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(contactView, turn.lang, turn.question)
                          }
                          className="w-fit cursor-pointer text-sm font-medium text-accent hover:text-accent-hover"
                        >
                          {texts[turn.lang].contactLink}
                        </button>
                      ) : null}
                      {turn.call ? (
                        <p className="m-0 font-mono text-xs break-all text-muted">
                          <span className="sr-only">
                            {texts[turn.lang].called} :{" "}
                          </span>
                          GET {turn.call}
                        </p>
                      ) : null}
                      {turn === last && turn.call && turn.lang === "en" ? (
                        <p className="m-0 text-xs text-muted">
                          {texts.en.frenchFacts}
                        </p>
                      ) : null}
                      {turn === last && turn.call && !showsHuman ? (
                        <button
                          type="button"
                          onClick={onShowHuman}
                          className="w-fit cursor-pointer text-sm font-medium text-accent hover:text-accent-hover"
                        >
                          {texts[turn.lang].seeHuman}
                        </button>
                      ) : null}
                      {turn === last &&
                      turn.call &&
                      showsHuman &&
                      highlightCount > 0 ? (
                        <>
                          <p className="m-0">{texts[turn.lang].highlighted}</p>
                          <button
                            type="button"
                            onClick={onGoToFact}
                            className="w-fit cursor-pointer text-sm font-medium text-accent hover:text-accent-hover"
                          >
                            {texts[turn.lang].goToFact}
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ))}
                {last && (last.kind === "fixe" || last.kind === "papotage") ? (
                  <Examples
                    title={t.examplesTitle}
                    examples={examples}
                    onAsk={ask}
                  />
                ) : null}
                {turns.length === 0 && lexicon ? (
                  <Examples
                    title={t.examplesTitle}
                    examples={examples}
                    onAsk={ask}
                  />
                ) : null}
              </div>

              <ModeOptions
                t={t}
                capabilities={capabilities}
                mode={mode}
                progress={progress}
                notice={notice}
                recommended={recommended === "complet"}
                onActivate={activate}
                onDelete={deleteModel}
              />

              <form onSubmit={submit} className="flex items-center gap-2">
                <label htmlFor={`${dialogId}-question`} className="sr-only">
                  Ta question à Gally
                </label>
                <input
                  ref={input}
                  id={`${dialogId}-question`}
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder={t.placeholder}
                  autoComplete="off"
                  className="min-h-11 min-w-0 flex-1 rounded-full bg-page px-4 text-sm text-ink shadow-[0_0_0_1px_var(--line)] placeholder:text-muted"
                />
                <button
                  type="submit"
                  disabled={question.trim() === ""}
                  className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-on-accent disabled:cursor-default disabled:opacity-50"
                >
                  <Send aria-hidden="true" size={18} />
                  <span className="sr-only">{t.send}</span>
                </button>
              </form>
            </>
          )}

          {/* La réponse est annoncée une fois prête, pas à chaque frappe. */}
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
        </section>
      ) : null}

      <button
        ref={button}
        type="button"
        onClick={() => (open ? close() : show())}
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        className={`fixed right-4 bottom-4 z-40 cursor-pointer rounded-full p-1 ${open ? "max-md:hidden" : ""}`}
      >
        <GallySprite
          state={
            loading && (state === "veille" || state === "endormie")
              ? "chargement"
              : state
          }
          onDone={() =>
            setState((current) => (current === "reveil" ? "veille" : current))
          }
        />
        <span className="sr-only">{t.open}</span>
      </button>
    </div>
  );
}

function Examples({
  title,
  examples,
  onAsk,
}: {
  title: string;
  examples: string[];
  onAsk: (question: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-xs font-medium text-muted">{title}</p>
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {examples.map((example) => (
          <li key={example}>
            <button
              type="button"
              onClick={() => onAsk(example)}
              className="cursor-pointer rounded-full bg-neutral px-3 py-1.5 text-left text-sm text-ink hover:text-accent"
            >
              {example}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** L'issue d'une question non routée par le code, pour la mesure d'audience. */
function issueOf(result: CompletAnswer): string {
  switch (result.kind) {
    case "cv":
      return "routee-modele";
    case "refus":
    case "papotage":
      return result.kind;
    default:
      return "non-routee";
  }
}

function ModeOptions({
  t,
  capabilities,
  mode,
  progress,
  notice,
  recommended,
  onActivate,
  onDelete,
}: {
  t: (typeof texts)[Lang];
  capabilities: Capabilities | null;
  mode: Mode;
  progress: number | null;
  notice: Notice | null;
  recommended: boolean;
  onActivate: (adapter: NonNullable<Capabilities["adapter"]>) => void;
  onDelete: () => void;
}) {
  if (!capabilities) return null;
  const { adapter } = capabilities;
  const percent = progress === null ? 0 : Math.round(progress * 100);

  return (
    <section
      aria-label={t.options}
      className="flex flex-col gap-2 border-t border-line pt-3 text-sm text-body"
    >
      {notice ? <p className="m-0">{t[notice]}</p> : null}
      {progress !== null ? (
        <div className="flex flex-col gap-1.5">
          <p className="m-0">
            {t.loading} {percent} %
          </p>
          <div
            role="progressbar"
            aria-label={t.loadingLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 overflow-hidden rounded-full bg-neutral"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      ) : !adapter ? (
        <p className="m-0 text-xs text-muted">{t.noWebGpu}</p>
      ) : mode === "simple" ? (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => onActivate(adapter)}
            className={`w-fit cursor-pointer rounded-full px-3 py-2 text-left text-sm font-medium ${recommended ? "bg-accent text-on-accent" : "bg-neutral text-ink"}`}
          >
            {t.offer}
          </button>
          <p className="m-0 text-xs text-muted">
            {recommended ? t.offerRecommended : t.offerModest}
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={onDelete}
          className="w-fit cursor-pointer text-xs font-medium text-muted underline hover:text-ink"
        >
          {t.deleteModel}
        </button>
      )}
    </section>
  );
}
