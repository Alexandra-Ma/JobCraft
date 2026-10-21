import { MapPin } from "lucide-react";
import Image from "next/image";
import type { Profile } from "@/api/resources/profile";

export type ProfileAction = { label: string; onSelect: () => void };

export function ProfileView({
  profile,
  primary,
  secondary,
  portfolio = false,
}: {
  profile: Profile;
  primary?: ProfileAction;
  secondary?: ProfileAction;
  /** En Habillage Portfolio, la bannière montre déjà la photo, le nom et les actions. */
  portfolio?: boolean;
}) {
  if (portfolio) {
    return (
      <article className="flex flex-col gap-5">
        <h1 className="m-0 font-mono text-[13px] font-medium tracking-[0.08em] text-accent uppercase">
          À propos
        </h1>
        <p className="m-0 max-w-[40ch] text-[clamp(1.5rem,1.1rem+1.5vw,2.25rem)] leading-[1.4] font-medium tracking-[-0.015em] text-ink">
          {profile.summary}
        </p>
      </article>
    );
  }

  return (
    <article className="flex flex-col gap-10 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14">
      <div className="flex flex-wrap items-center gap-6 sm:gap-10">
        <Image
          src={profile.photo.url}
          alt={profile.photo.alt}
          width={152}
          height={152}
          unoptimized={profile.photo.url.endsWith(".svg")}
          className="size-24 rounded-full bg-neutral object-cover sm:size-38"
        />
        <div className="min-w-0 flex-[1_1_360px]">
          <p className="m-0 inline-flex items-center gap-2 text-sm font-medium text-accent">
            <MapPin aria-hidden="true" size={16} strokeWidth={1.8} />
            {profile.location}
          </p>
          <h1 className="mt-2.5 text-4xl leading-none font-bold tracking-[-0.035em] sm:text-6xl">
            {profile.name}
          </h1>
          <p className="mt-3 text-xl font-medium text-accent sm:text-2xl">
            {profile.title}
          </p>
        </div>
      </div>

      <p className="m-0 max-w-[60ch] text-lg leading-relaxed text-body sm:text-xl sm:leading-[1.6]">
        {profile.summary}
      </p>

      {primary || secondary ? (
        <div className="flex flex-wrap gap-3">
          {primary ? (
            <button
              type="button"
              onClick={primary.onSelect}
              className="inline-flex min-h-13 cursor-pointer items-center rounded-full bg-accent px-6 font-semibold text-on-accent hover:bg-accent-hover"
            >
              {primary.label}
            </button>
          ) : null}
          {secondary ? (
            <button
              type="button"
              onClick={secondary.onSelect}
              className="inline-flex min-h-13 cursor-pointer items-center rounded-full bg-neutral px-6 font-semibold text-ink"
            >
              {secondary.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
