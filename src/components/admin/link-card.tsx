import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { type Tone, toneClasses } from "@/admin/status-tones";

/**
 * A link to another element of the Backoffice (a CV, an Annonce, a Candidature), shown
 * as a card so it reads as one: its icon, its name, what it is, a badge, an arrow.
 */
export function LinkCard({
  href,
  icon: Icon,
  title,
  detail,
  badge,
  tone = "neutral",
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  detail?: string;
  badge?: string;
  /** The color of the badge, when it tells a status. */
  tone?: Tone;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center gap-3 rounded-xl bg-surface px-4 py-3 text-ink no-underline shadow-[0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[0_0_0_1px_var(--accent)]"
    >
      <Icon
        aria-hidden="true"
        size={20}
        strokeWidth={1.8}
        className="shrink-0 text-muted"
      />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold [overflow-wrap:anywhere]">
          {title}
        </span>
        {detail ? (
          <span className="block text-[13px] text-muted">{detail}</span>
        ) : null}
      </span>
      {badge ? (
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${toneClasses[tone]}`}
        >
          {badge}
        </span>
      ) : null}
      <ChevronRight
        aria-hidden="true"
        size={18}
        className="shrink-0 text-muted"
      />
    </Link>
  );
}
