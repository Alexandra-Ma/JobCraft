"use client";

import { useEffect, useState } from "react";
import type { ThemedToken } from "shiki/core";
import { codeTheme, getHighlighter } from "@/lib/highlighter";

export function CodeView({
  code,
  lang,
  label = `Réponse ${lang.toUpperCase()}`,
}: {
  code: string;
  lang: "json" | "yaml";
  label?: string;
}) {
  const [lines, setLines] = useState<ThemedToken[][] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLines(null);
    getHighlighter().then((highlighter) => {
      if (cancelled) return;
      const { tokens } = highlighter.codeToTokens(code, {
        lang,
        theme: codeTheme.name ?? "atelier-code",
      });
      setLines(tokens);
    });
    return () => {
      cancelled = true;
    };
  }, [code, lang]);

  return (
    // Zone défilante : atteignable au clavier pour faire défiler les longues lignes.
    <section
      // biome-ignore lint/a11y/noNoninteractiveTabindex: une région qui défile doit pouvoir recevoir le focus (WCAG 2.1.1)
      tabIndex={0}
      aria-label={label}
      className="overflow-x-auto rounded-[20px] bg-code shadow-[0_0_0_1px_var(--code-border)]"
    >
      <pre className="m-0 px-8 py-7 font-mono text-sm leading-[1.8] text-code-text">
        <code>
          {lines
            ? lines.map((line, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: les lignes n'ont pas d'identité propre
                <span key={i} className="block whitespace-pre">
                  {line.map((token, j) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: idem pour les jetons d'une ligne
                    <span key={j} style={{ color: token.color }}>
                      {token.content}
                    </span>
                  ))}
                  {line.length === 0 ? "\n" : null}
                </span>
              ))
            : code}
        </code>
      </pre>
    </section>
  );
}
