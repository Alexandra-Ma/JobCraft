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
  buildLexicon,
  type Lexicon,
  type LexiconSources,
} from "@/assistant/lexicon";
import {
  type AssistantView,
  type Lang,
  routeQuestion,
} from "@/assistant/router";
import { answerFor, texts } from "@/assistant/texts";
import { track } from "@/lib/analytics";
import { GallySprite, type GallyState } from "./gally-sprite";

/** Une question posée à Gally et ce qu'elle a répondu. */
type Turn = {
  id: number;
  question: string;
  lang: Lang;
  answer: string;
  /** L'appel effectué, s'il y en a eu un. */
  call: string | null;
};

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

/** Le Lexique, construit à partir de l'API comme le ferait n'importe quel client. */
async function loadLexicon(): Promise<Lexicon> {
  const [skills, skillsEn, experiences, projects] = await Promise.all([
    getJson<LexiconSources["skills"]>("/skills"),
    getJson<LexiconSources["skillsEn"]>("/skills?lang=en"),
    getJson<LexiconSources["experiences"]>("/experiences"),
    getJson<LexiconSources["projects"]>("/projects"),
  ]);
  return buildLexicon({ skills, skillsEn, experiences, projects });
}

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isSmallScreen = () => window.matchMedia("(max-width: 767px)").matches;

/**
 * Gally, l'Assistant (Mode Simple) : le code route la question, l'Aperçu navigue,
 * et Gally ne dit que des textes fixes.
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
  const [lexicon, setLexicon] = useState<Lexicon | null>(null);
  const [wakeFailed, setWakeFailed] = useState(false);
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
  const t = texts[last?.lang ?? "fr"];

  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Le Lexique n'est chargé qu'au premier réveil de Gally.
  useEffect(() => {
    if (!open || lexicon) return;
    let cancelled = false;
    setWakeFailed(false);
    loadLexicon()
      .then((loaded) => !cancelled && setLexicon(loaded))
      .catch(() => !cancelled && setWakeFailed(true));
    return () => {
      cancelled = true;
    };
  }, [open, lexicon]);

  useEffect(() => {
    if (open && !collapsed) input.current?.focus();
  }, [open, collapsed]);

  function show() {
    setOpen(true);
    setCollapsed(false);
    if (state === "endormie") setState("veille");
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
    const turn: Turn = view
      ? {
          id: nextId.current++,
          question: asked,
          lang,
          answer: answerFor(view, entities, lang),
          call: navigate(view, lang, asked),
        }
      : {
          id: nextId.current++,
          question: asked,
          lang,
          answer: texts[lang].unrouted,
          call: null,
        };
    track("gally-question", {
      mode: "simple",
      issue: view ? "routee-code" : "non-routee",
    });

    // Gally réfléchit un instant, puis répond ; sans animation, elle répond tout de suite.
    const pause = prefersReducedMotion() ? 0 : 450;
    setState("reflechit");
    later(pause, () => {
      setTurns((current) => [...current.slice(-4), turn]);
      setState(view ? "repond" : "perplexe");
      // Sur un petit écran, la fenêtre se replie pour laisser voir l'Aperçu.
      if (view && isSmallScreen()) setCollapsed(true);
      later(view ? 2200 : 3500, () => setState("veille"));
    });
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
                {t.mode}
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
                    <div className="flex flex-col gap-2 rounded-2xl bg-page p-3 text-sm leading-relaxed text-body">
                      <p className="m-0">{turn.answer}</p>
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
                {last && !last.call ? (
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
            {last ? last.answer : ""}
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
        <GallySprite state={state} />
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
