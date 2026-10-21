"use client";

import { useState } from "react";

export type Exchange = {
  url: string;
  accept: string;
  status: number;
  statusText: string;
  durationMs: number;
  contentType: string;
  body: string;
};

export function RequestBar({ exchange }: { exchange: Exchange }) {
  const [copied, setCopied] = useState(false);
  // Une URL avec une chaîne de requête est citée, pour que le shell n'interprète ni `?` ni `&`.
  const target = exchange.url.includes("?")
    ? `"${exchange.url}"`
    : exchange.url;
  const command = `curl -H "Accept: ${exchange.accept}" ${target}`;
  const failed = exchange.status >= 400;

  async function copy() {
    await navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section
      aria-label="Requête"
      className="vt-requete flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-code py-2.5 pr-2.5 pl-[18px] text-code-text shadow-[0_0_0_1px_var(--code-border)] print:hidden"
    >
      <code
        data-testid="curl-command"
        className="min-w-0 flex-[1_1_340px] font-mono text-[13px] break-all"
      >
        <span className="text-code-key">curl</span> -H{" "}
        <span className="text-code-string">"Accept: {exchange.accept}"</span>{" "}
        {target}
      </code>
      <span
        data-testid="response-status"
        className={`rounded-full px-2.5 py-1 font-mono text-xs ${
          failed
            ? "bg-status-error text-status-error-ink"
            : "bg-status text-status-ink"
        }`}
      >
        {exchange.status} {exchange.statusText}
      </span>
      <span
        data-testid="response-duration"
        className="font-mono text-xs text-code-meta"
      >
        {Math.round(exchange.durationMs)} ms
      </span>
      <span
        data-testid="response-content-type"
        className="font-mono text-xs text-code-meta"
      >
        {exchange.contentType}
      </span>
      <button
        type="button"
        onClick={copy}
        className="min-h-9 cursor-pointer rounded-[10px] bg-brand px-3.5 text-[13px] font-medium text-white hover:bg-brand-hover"
      >
        <span aria-live="polite">{copied ? "Copié" : "Copier"}</span>
      </button>
    </section>
  );
}
