import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type {
  Message,
  MessageStreamParams,
  TextBlockParam,
  Usage,
} from "@anthropic-ai/sdk/resources/messages/messages";
import type { Provider } from "./provider";

/** A recent Sonnet: good writing at a fair price (ADR 0008). `CV_MODEL` changes it. */
export const defaultModel = "claude-sonnet-5-5";

/** What the connector reads of Claude's answer. */
export type ClaudeReply = Pick<Message, "content" | "stop_reason" | "model"> & {
  usage: Pick<
    Usage,
    | "input_tokens"
    | "output_tokens"
    | "cache_creation_input_tokens"
    | "cache_read_input_tokens"
  >;
};

/** Sends a request to Claude; replaced by a simulated client in the tests. */
export type ClaudeSend = (
  params: MessageStreamParams,
  signal?: AbortSignal,
) => Promise<ClaudeReply>;

/** The Anthropic SDK, streamed: a long answer does not hit the HTTP timeout. */
function sdkSend(): ClaudeSend {
  const client = new Anthropic();
  return (params, signal) =>
    client.messages.stream(params, signal ? { signal } : {}).finalMessage();
}

/**
 * The Claude API behind the Provider interface (ADR 0008). The rules and the Corpus
 * are cached from one generation to the next; the output follows the JSON schema of
 * the request, and the generator checks it again with Zod. On the second try, Claude
 * is told why its first output was refused.
 */
export function claudeProvider(
  model: string = defaultModel,
  send: ClaudeSend = sdkSend(),
): Provider {
  return {
    async generate(request) {
      // The schema only: the generator parses, to retry an invalid output itself.
      const { type, schema } = zodOutputFormat(request.schema);
      const content: TextBlockParam[] = [];
      if (request.context) {
        content.push({
          type: "text",
          text: request.context,
          cache_control: { type: "ephemeral" },
        });
      }
      content.push({ type: "text", text: request.content });
      if (request.previousError) {
        content.push({
          type: "text",
          text: `# Ta sortie précédente a été refusée\n${request.previousError}\nCorrige-la.`,
        });
      }
      const reply = await send(
        {
          model,
          max_tokens: 32000,
          system: [
            {
              type: "text",
              text: request.system,
              cache_control: { type: "ephemeral" },
            },
          ],
          messages: [
            {
              role: "user",
              content,
            },
          ],
          output_config: { format: { type, schema } },
        },
        request.signal,
      );
      if (reply.stop_reason === "refusal") {
        throw new Error("Claude a refusé de rédiger ce texte.");
      }
      if (reply.stop_reason === "max_tokens") {
        throw new Error("La réponse de Claude a été coupée : trop longue.");
      }
      const text = reply.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("");
      const usage = reply.usage;
      return {
        output: parseJson(text),
        model: reply.model,
        // Cached or not, the whole prompt was read.
        inputTokens:
          usage.input_tokens +
          (usage.cache_creation_input_tokens ?? 0) +
          (usage.cache_read_input_tokens ?? 0),
        outputTokens: usage.output_tokens,
      };
    },
  };
}

/** Malformed JSON stays text: the schema refuses it, and the generator retries. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
