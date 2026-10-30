import type { MessageStreamParams } from "@anthropic-ai/sdk/resources/messages/messages";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import {
  type ClaudeReply,
  claudeProvider,
  defaultModel,
} from "@/generator/claude-provider";
import type { CvSource } from "@/generator/cv";
import { generateCv } from "@/generator/generate";
import { providerFromEnv } from "@/generator/provider-from-env";

const corpus = () => corpusStore().readComplete();
const store = () => openCvStore(corpusStore().connection());
const cible = { title: "Développeuse React", keywords: ["React"] };
const source: CvSource = { kind: "cible", cible };

const draft = () => ({
  title: corpus().profile.title.fr,
  summary: { text: "Profil.", facts: ["profile/summary"] },
  experiences: [],
  skills: ["react"],
  education: [],
  keywords: [{ term: "React", facts: ["skills/react"] }],
});

/** The tokens recorded on the CV. */
const tokens = (id: number) =>
  corpusStore()
    .connection()
    .prepare("SELECT input_tokens, output_tokens FROM cvs WHERE id = ?")
    .get(id);

const reply = (
  text: string,
  stopReason: ClaudeReply["stop_reason"] = "end_turn",
): ClaudeReply => ({
  content: [{ type: "text", text, citations: null }],
  stop_reason: stopReason,
  model: defaultModel,
  usage: {
    input_tokens: 100,
    output_tokens: 50,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 4000,
  },
});

/** A simulated Claude: answers the replies in turn, and keeps the requests. */
function simulatedClaude(replies: ClaudeReply[]) {
  const requests: MessageStreamParams[] = [];
  const send = async (params: MessageStreamParams) => {
    requests.push(params);
    const next = replies.shift();
    if (!next) throw new Error("No reply left.");
    return next;
  };
  return { provider: claudeProvider(undefined, send), requests };
}

describe("Fournisseur Claude", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("envoie les règles et le Corpus en cache, puis la Cible, avec le schéma de sortie", async () => {
    const { provider, requests } = simulatedClaude([
      reply(JSON.stringify(draft())),
    ]);

    const id = await generateCv(corpus(), source, provider, store());

    const request = requests[0];
    expect(request?.model).toBe("claude-sonnet-5-5");
    expect(request?.system).toEqual([
      expect.objectContaining({
        text: expect.stringContaining("Règle absolue : rien n'est inventé"),
        cache_control: { type: "ephemeral" },
      }),
    ]);
    expect(request?.messages[0]?.content).toEqual([
      expect.objectContaining({
        text: expect.stringContaining("experiences/elloha/missions/0"),
        cache_control: { type: "ephemeral" },
      }),
      { type: "text", text: expect.stringContaining("Développeuse React") },
    ]);
    expect(request?.output_config?.format?.type).toBe("json_schema");
    // The cached tokens count: the whole prompt was read.
    expect(store().get(id)).toMatchObject({
      generation: "done",
      model: "claude-sonnet-5-5",
    });
    expect(tokens(id)).toEqual({ input_tokens: 4100, output_tokens: 50 });
  });

  it("réessaie une sortie invalide en disant à Claude pourquoi, et compte les deux essais", async () => {
    const { provider, requests } = simulatedClaude([
      reply("{ pas du JSON"),
      reply(JSON.stringify(draft())),
    ]);

    const id = await generateCv(corpus(), source, provider, store());

    expect(store().get(id)?.generation).toBe("done");
    expect(tokens(id)).toEqual({ input_tokens: 8200, output_tokens: 100 });
    expect(requests[1]?.messages[0]?.content).toContainEqual({
      type: "text",
      text: expect.stringContaining("Ta sortie précédente a été refusée"),
    });
  });

  it("échoue clairement sur un refus ou une réponse coupée", async () => {
    const cases: [ClaudeReply["stop_reason"], string][] = [
      ["refusal", "Claude a refusé"],
      ["max_tokens", "coupée"],
    ];
    for (const [stopReason, message] of cases) {
      const { provider } = simulatedClaude([reply("", stopReason)]);

      const id = await generateCv(corpus(), source, provider, store());

      expect(store().get(id)?.generation).toBe("failed");
      expect(store().failure(id)).toContain(message);
    }
  });

  it("utilise le modèle demandé", async () => {
    const requests: MessageStreamParams[] = [];
    const provider = claudeProvider("claude-opus-5-5", async (params) => {
      requests.push(params);
      return reply(JSON.stringify(draft()));
    });

    await generateCv(corpus(), source, provider, store());

    expect(requests[0]?.model).toBe("claude-opus-5-5");
  });
});

describe("Choix du fournisseur", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("dit pourquoi la génération n'est pas disponible, sans fournisseur ou sans clé", () => {
    vi.stubEnv("CV_PROVIDER", "");
    expect(providerFromEnv()).toEqual({
      unavailable: expect.stringContaining("CV_PROVIDER"),
    });

    vi.stubEnv("CV_PROVIDER", "claude");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(providerFromEnv()).toEqual({
      unavailable: expect.stringContaining("ANTHROPIC_API_KEY"),
    });

    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");
    expect(providerFromEnv()).toHaveProperty("provider");
  });
});
