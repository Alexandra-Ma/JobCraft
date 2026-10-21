"use client";

import { FileText, Mail, MapPin } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { apiBasePath } from "@/api/openapi";
import type { Profile } from "@/api/resources/profile";
import type { Lang } from "@/assistant/router";

const actions: Record<Lang, { contact: string; resume: string }> = {
  fr: { contact: "Me contacter", resume: "Voir mon CV" },
  en: { contact: "Contact me", resume: "View my resume" },
};

/**
 * Bannière du Portfolio : identité, accroche et deux actions, d'après la réponse de `/profile`
 * (appelée par HTTP comme le reste de l'interface, ADR 0001). Quand elle quitte l'écran,
 * `data-banniere="repliee"` sur <html> fait apparaître l'identité compacte de l'en-tête.
 */
export function PortfolioBanner({
  dataVersion,
  lang,
  onContact,
  onResume,
}: {
  dataVersion?: string;
  lang: Lang;
  onContact: () => void;
  onResume: () => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const banner = useRef<HTMLElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `dataVersion` relance l'appel quand le Corpus change
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBasePath}/profile${lang === "en" ? "?lang=en" : ""}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then((response) => response.json() as Promise<Profile>)
      .then(setProfile)
      .catch(() => {
        // Sans profil, la bannière reste vide : l'Aperçu affiche l'erreur s'il y en a une.
      });
    return () => controller.abort();
  }, [dataVersion, lang]);

  useEffect(() => {
    const element = banner.current;
    if (!element) return;
    const root = document.documentElement;
    // Cachée sous l'en-tête collant, la bannière compte déjà comme repliée.
    const header = document.querySelector<HTMLElement>(".site-header");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) delete root.dataset.banniere;
        else root.dataset.banniere = "repliee";
      },
      { rootMargin: `-${header?.offsetHeight ?? 0}px 0px 0px 0px` },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      delete root.dataset.banniere;
    };
  }, []);

  return (
    <section
      ref={banner}
      aria-label="Présentation"
      aria-busy={!profile}
      className="vt-banniere relative mx-4 mt-1 overflow-hidden rounded-[32px] bg-(image:--portfolio-hero) px-6 pt-9 pb-14 text-(--portfolio-hero-ink) shadow-(--portfolio-shadow-2) sm:mx-6 sm:mt-2 sm:rounded-(--portfolio-radius-hero) sm:px-[88px] sm:pt-[88px] sm:pb-24 print:mx-0 print:bg-none print:p-0 print:text-ink print:shadow-none"
    >
      {/* Décor : deux cercles concentriques et un semis de points. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-32 size-[520px] text-(--portfolio-hero-deco) print:hidden"
        viewBox="0 0 520 520"
        fill="none"
        stroke="currentColor"
      >
        <circle cx="260" cy="260" r="258" strokeWidth="2" />
        <circle cx="260" cy="260" r="180" strokeWidth="2" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] bottom-12 h-24 w-40 text-(--portfolio-hero-deco) max-sm:hidden print:hidden"
        viewBox="0 0 160 96"
        fill="currentColor"
      >
        {Array.from({ length: 24 }, (_, index) => (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: décor statique
            key={index}
            cx={8 + (index % 8) * 20}
            cy={8 + Math.floor(index / 8) * 40}
            r="3"
          />
        ))}
      </svg>

      <div className="relative mx-auto flex max-w-[1180px] flex-wrap items-center gap-7 sm:gap-[72px]">
        <div className="relative size-32 flex-none sm:size-56 print:hidden">
          <span
            aria-hidden="true"
            className="absolute -inset-[42px] rounded-full bg-(image:--portfolio-halo) sm:-inset-[74px]"
          />
          {profile ? (
            <Image
              src={profile.photo.url}
              alt={profile.photo.alt}
              width={224}
              height={224}
              preload
              unoptimized={profile.photo.url.endsWith(".svg")}
              className="relative size-32 rounded-full border-4 border-white/55 bg-white/18 object-cover sm:size-56"
            />
          ) : (
            <span className="relative block size-32 rounded-full border-4 border-white/55 bg-white/18 sm:size-56" />
          )}
        </div>

        <div className="relative min-w-0 flex-[1_1_280px] sm:flex-[1_1_560px]">
          {profile ? (
            <>
              <p className="m-0 inline-flex items-center gap-2 text-[15px] font-medium text-(--portfolio-hero-muted) sm:text-[17px] print:text-muted">
                <MapPin aria-hidden="true" size={18} strokeWidth={1.8} />
                {profile.location}
              </p>
              <p className="mt-2.5 mb-0 text-[52px] leading-[0.94] font-extrabold tracking-[-0.045em] sm:mt-3.5 sm:text-[clamp(3.25rem,1.6rem+5.6vw,7rem)]">
                {profile.name}
              </p>
              <p className="mt-3 mb-0 text-[21px] font-semibold sm:mt-5 sm:text-3xl">
                {profile.title}
              </p>
              <p className="mt-2.5 mb-0 max-w-[40ch] text-[17px] leading-normal text-(--portfolio-hero-muted) sm:text-xl print:text-body">
                {profile.tagline}
              </p>
            </>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-9 print:hidden">
            <button
              type="button"
              onClick={onContact}
              className="inline-flex min-h-13 flex-[1_1_100%] cursor-pointer items-center justify-center gap-2.5 rounded-full border-0 bg-white px-[26px] text-base font-bold text-[#0b1b33] transition-[transform,box-shadow] duration-200 hover:-translate-y-px hover:shadow-(--portfolio-shadow-2) focus-visible:outline-white sm:flex-none motion-reduce:transition-none"
            >
              <Mail aria-hidden="true" size={18} strokeWidth={1.8} />
              {actions[lang].contact}
            </button>
            <button
              type="button"
              onClick={onResume}
              className="inline-flex min-h-13 flex-[1_1_100%] cursor-pointer items-center justify-center gap-2.5 rounded-full border-0 bg-white/10 px-[26px] text-base font-semibold text-white shadow-[inset_0_0_0_1.5px_var(--portfolio-hero-line)] hover:bg-white/16 focus-visible:outline-white sm:flex-none"
            >
              <FileText aria-hidden="true" size={18} strokeWidth={1.8} />
              {actions[lang].resume}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
