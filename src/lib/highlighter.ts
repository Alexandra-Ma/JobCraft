import type { HighlighterCore, ThemeRegistration } from "shiki/core";

export const codeTheme: ThemeRegistration = {
  name: "atelier-code",
  type: "dark",
  colors: {
    "editor.background": "#0b1b33",
    "editor.foreground": "#e6ebf5",
  },
  tokenColors: [
    { scope: ["punctuation"], settings: { foreground: "#8c9ab3" } },
    {
      scope: [
        "support.type.property-name",
        "punctuation.support.type.property-name",
        "entity.name.tag.yaml",
      ],
      settings: { foreground: "#a9bdff" },
    },
    {
      scope: ["string", "string punctuation.definition.string"],
      settings: { foreground: "#ffc07a" },
    },
    {
      scope: ["constant.language", "constant.numeric"],
      settings: { foreground: "#f2a6d3" },
    },
  ],
};

let highlighter: Promise<HighlighterCore> | undefined;

/** Coloriseur chargé à la demande, limité aux formats servis par l'API (JSON, YAML). */
export function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] =
      await Promise.all([
        import("shiki/core"),
        import("shiki/engine/javascript"),
      ]);
    return createHighlighterCore({
      themes: [codeTheme],
      langs: [import("shiki/langs/json.mjs"), import("shiki/langs/yaml.mjs")],
      engine: createJavaScriptRegexEngine(),
    });
  })();
  return highlighter;
}
