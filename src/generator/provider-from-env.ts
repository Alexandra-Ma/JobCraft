import { claudeProvider } from "./claude-provider";
import { demoProvider, type Provider } from "./provider";

export type ProviderChoice = { provider: Provider } | { unavailable: string };

/**
 * The Provider chosen by `CV_PROVIDER`: `claude` (the Claude API, model `CV_MODEL`) or
 * `demo` (no LLM: development and end-to-end tests). Otherwise, why no generation is
 * possible, in words for the Backoffice.
 */
export function providerFromEnv(): ProviderChoice {
  switch (process.env.CV_PROVIDER) {
    case "demo":
      return { provider: demoProvider };
    case "claude":
      if (!process.env.ANTHROPIC_API_KEY) {
        return {
          unavailable:
            "La clé de l'API Claude manque (variable ANTHROPIC_API_KEY) : la génération n'est pas disponible.",
        };
      }
      return {
        provider: claudeProvider(process.env.CV_MODEL || undefined),
      };
    default:
      return {
        unavailable:
          "Aucun fournisseur de LLM n'est configuré (variable CV_PROVIDER) : la génération n'est pas disponible.",
      };
  }
}
