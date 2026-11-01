import type { ReactNode } from "react";
import { type Tone, toneClasses } from "@/admin/status-tones";

/** A status as a badge, in its color (design A, 2026-11-01). */
export function StatusBadge({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${toneClasses[tone]}`}
    >
      {children}
    </span>
  );
}
