import { stripThink } from "./triage";

/*
 * Le moteur du Mode Complet, derrière une interface minimale : WebLLM dans un
 * Web Worker en vrai, un faux moteur scriptable dans les tests.
 */

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type CompleteOptions = {
  /** Schéma JSON qui contraint la sortie (grammaire). */
  json?: object;
  temperature?: number;
  maxTokens?: number;
  repetitionPenalty?: number;
};

export interface Engine {
  /** Télécharge (ou relit depuis le cache) et prépare le modèle ; `fraction` va de 0 à 1. */
  load(onProgress: (fraction: number) => void): Promise<void>;
  /** La réponse du modèle, sans le `<think></think>` de Qwen3. */
  complete(messages: ChatMessage[], options?: CompleteOptions): Promise<string>;
  unload(): Promise<void>;
  /** Vide le cache du navigateur : le modèle devra être retéléchargé. */
  clearCache(): Promise<void>;
}

/**
 * Le faux moteur, décrit par les tests avant le chargement de la page
 * (`page.addInitScript`). En production, ce crochet n'existe pas.
 */
export type FakeEngineScript = {
  /** Fait échouer le chargement, comme une machine à court de mémoire. */
  failLoad?: boolean;
  /** Durée du faux téléchargement, en millisecondes. */
  loadMs?: number;
  reply: (messages: ChatMessage[], options: CompleteOptions) => string;
};

declare global {
  interface Window {
    gallyFakeEngine?: FakeEngineScript;
  }
}

function fakeEngine(script: FakeEngineScript): Engine {
  return {
    async load(onProgress) {
      const steps = 4;
      for (let step = 1; step <= steps; step++) {
        await new Promise((resolve) =>
          setTimeout(resolve, (script.loadMs ?? 400) / steps),
        );
        if (script.failLoad && step === 2) {
          throw new Error("Device lost (faux moteur)");
        }
        onProgress(step / steps);
      }
    },
    async complete(messages, options = {}) {
      return stripThink(script.reply(messages, options));
    },
    async unload() {},
    async clearCache() {},
  };
}

function webLlmEngine(model: string): Engine {
  let worker: Worker | null = null;
  let engine: import("@mlc-ai/web-llm").WebWorkerMLCEngine | null = null;

  return {
    async load(onProgress) {
      const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
      worker = new Worker(new URL("./webllm.worker.ts", import.meta.url), {
        type: "module",
      });
      engine = await CreateWebWorkerMLCEngine(worker, model, {
        initProgressCallback: (report) => onProgress(report.progress),
      });
    },
    async complete(messages, options = {}) {
      if (!engine) throw new Error("Le modèle n'est pas chargé.");
      const response = await engine.chat.completions.create({
        messages,
        temperature: options.temperature ?? 0,
        max_tokens: options.maxTokens ?? 120,
        repetition_penalty: options.repetitionPenalty,
        extra_body: { enable_thinking: false },
        response_format: options.json
          ? { type: "json_object", schema: JSON.stringify(options.json) }
          : undefined,
      });
      return stripThink(response.choices[0]?.message.content ?? "");
    },
    async unload() {
      await engine?.unload().catch(() => {});
      worker?.terminate();
      engine = null;
      worker = null;
    },
    async clearCache() {
      const { deleteModelAllInfoInCache } = await import("@mlc-ai/web-llm");
      await deleteModelAllInfoInCache(model);
    },
  };
}

/** Le moteur du modèle donné : le faux si un test l'a décrit, WebLLM sinon. */
export function createEngine(model: string): Engine {
  const script =
    typeof window === "undefined" ? undefined : window.gallyFakeEngine;
  return script ? fakeEngine(script) : webLlmEngine(model);
}
