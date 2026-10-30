import { demoProvider, type Provider } from "./provider";

/**
 * The Provider chosen by `CV_PROVIDER`: `demo` (no LLM: development and end-to-end
 * tests). The Claude API comes with ticket 04. Without one, no generation.
 */
export function providerFromEnv(): Provider | null {
  return process.env.CV_PROVIDER === "demo" ? demoProvider : null;
}
