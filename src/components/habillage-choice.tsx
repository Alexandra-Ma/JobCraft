"use client";

import { ArrowRight, ArrowUpRight, Braces, Paintbrush } from "lucide-react";
import Image from "next/image";
import { type ReactElement, useEffect, useRef, useState } from "react";
import type { Profile } from "@/api/resources/profile";
import { track } from "@/lib/analytics";
import type { Habillage } from "@/lib/habillage";
import { useApi } from "@/lib/use-api";
import {
  chooseHabillage,
  skipHabillageChoice,
  useHabillage,
} from "@/lib/use-habillage";
import { GallySprite } from "./gally/gally-sprite";

/** « Développeuse frontend » en milieu de phrase. */
function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Après le choix, le focus va à l'Aperçu plutôt que de retomber sur <body>. */
function focusPreview() {
  requestAnimationFrame(() => document.getElementById("apercu")?.focus());
}

/** Aperçu miniature du Portfolio : bannière, menu, cartes. */
function PortfolioThumbnail() {
  return (
    <span
      aria-hidden="true"
      className="flex h-[196px] flex-col gap-2 rounded-[18px] bg-page p-3 shadow-[inset_0_0_0_1px_var(--line)]"
    >
      <span className="flex flex-[0_0_46%] items-center gap-2.5 rounded-xl bg-(image:--portfolio-hero) px-3.5">
        <span className="size-[30px] rounded-full bg-white/35 shadow-[0_0_0_6px_rgba(176,193,255,0.35)]" />
        <span className="flex flex-1 flex-col gap-[5px]">
          <span className="h-[9px] w-[64%] rounded-[3px] bg-white" />
          <span className="h-1.5 w-[40%] rounded-[3px] bg-white/70" />
        </span>
      </span>
      <span className="flex justify-center gap-1">
        <span className="h-2.5 w-[34px] rounded-full bg-accent" />
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className="h-2.5 w-[26px] rounded-full bg-neutral"
          />
        ))}
      </span>
      <span className="grid flex-1 grid-cols-3 gap-1.5">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className="rounded-lg bg-surface shadow-[0_0_0_1px_var(--line)]"
          />
        ))}
      </span>
    </span>
  );
}

/** Aperçu miniature de l'API : un appel et le début de sa vraie réponse JSON. */
function ApiThumbnail({ profile }: { profile: Profile | null }) {
  const lines: [string, string][] = profile
    ? [
        ["name", profile.name],
        ["title", profile.title],
        ["location", profile.location],
      ]
    : [];
  return (
    <span
      aria-hidden="true"
      className="flex h-[196px] flex-col gap-2.5 overflow-hidden rounded-[18px] bg-code px-4 py-3.5 font-mono text-xs leading-relaxed text-code-text shadow-[inset_0_0_0_1px_var(--code-border)]"
    >
      <span className="block truncate">
        <span className="text-code-key">$ curl</span> …/api/v1/profile{" "}
        <span className="text-status-ink">200</span>
      </span>
      <span className="block whitespace-pre">
        <span className="block text-code-key">{"{"}</span>
        {lines.map(([key, value]) => (
          <span key={key} className="block">
            <span className="text-code-key">{`  "${key}"`}</span>
            <span className="text-code-meta">: </span>
            <span className="text-code-string">{`"${value}"`}</span>
          </span>
        ))}
        <span className="block text-code-key">{"}"}</span>
      </span>
    </span>
  );
}

const choices: {
  habillage: Habillage;
  title: string;
  description: string;
  Icon: typeof Braces;
  Thumbnail: (props: { profile: Profile | null }) => ReactElement;
}[] = [
  {
    habillage: "portfolio",
    title: "Version portfolio",
    description: "Mon parcours mis en forme",
    Icon: Paintbrush,
    Thumbnail: PortfolioThumbnail,
  },
  {
    habillage: "api",
    title: "Version API",
    description: "Pour les devs, avec de vraies requêtes",
    Icon: Braces,
    Thumbnail: ApiThumbnail,
  },
];

/**
 * Écran de choix de l'Habillage, à la première visite : ni choix mémorisé, ni lien qui
 * l'impose, ni « Passer » dans la session. Il n'apparaît qu'après l'hydratation.
 */
export function HabillageChoice() {
  const habillage = useHabillage();
  const [mounted, setMounted] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const open = mounted && habillage === null;
  // Le Profil n'est demandé à l'API que si l'écran s'affiche.
  const profile = useApi<Profile>(open ? "/profile" : null);

  useEffect(() => setMounted(true), []);

  // Le focus va à la première carte : sinon Chrome le donne à la zone qui défile.
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element || element.open) return;
    element.showModal();
    element.querySelector("button")?.focus();
  }, [open]);

  if (!open) return null;

  function choose(next: Habillage) {
    track("Habillage choisi", { habillage: next, origine: "ecran" });
    // La boîte de dialogue se ferme avec la mise à jour : le focus ne peut partir qu'après.
    chooseHabillage(next).then(focusPreview);
  }

  function skip() {
    skipHabillageChoice();
    track("Habillage choisi", { habillage: "portfolio", origine: "passer" });
    focusPreview();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="habillage-choice-title"
      // Échap équivaut à « Passer ».
      onCancel={(event) => {
        event.preventDefault();
        skip();
      }}
      className="habillage-choice m-auto w-[calc(100%-32px)] max-w-[940px] overflow-visible bg-transparent p-0 text-body backdrop:bg-transparent"
    >
      <div className="relative mt-[104px] flex max-h-[calc(100dvh-136px)] flex-col gap-5 overflow-y-auto rounded-[28px] bg-surface p-6 shadow-(--portfolio-shadow-3) sm:gap-7 sm:rounded-(--portfolio-radius-panel) sm:p-12 sm:pt-11">
        <div className="flex min-h-16 items-center gap-4">
          {profile ? (
            <>
              <Image
                src={profile.photo.url}
                alt=""
                width={64}
                height={64}
                className="size-16 flex-none rounded-full border-2 border-surface bg-neutral object-cover"
              />
              <p className="m-0 text-lg leading-snug">
                Bonjour, je suis{" "}
                <strong className="font-extrabold text-ink">
                  {profile.name}
                </strong>
                , {lowerFirst(profile.title)}
              </p>
            </>
          ) : null}
        </div>
        <h2
          id="habillage-choice-title"
          className="m-0 text-[28px] leading-[1.08] font-extrabold tracking-[-0.035em] text-ink sm:text-[44px]"
        >
          Comment voulez-vous découvrir mon parcours ?
        </h2>
        <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-5">
          {choices.map(
            ({ habillage: value, title, description, Icon, Thumbnail }) => (
              <button
                key={value}
                type="button"
                onClick={() => choose(value)}
                className="flex w-full cursor-pointer flex-col gap-5 rounded-(--portfolio-radius-card) border-0 bg-surface p-[18px] text-left shadow-[0_0_0_1px_var(--line),var(--portfolio-shadow-2)] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-[0_0_0_2px_var(--accent),var(--portfolio-shadow-3)] focus-visible:outline-offset-4 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <Thumbnail profile={profile} />
                <span className="flex items-center gap-3.5 px-1.5 pb-1.5">
                  <span className="inline-flex size-11 flex-none items-center justify-center rounded-[14px] bg-accent-soft text-accent">
                    <Icon aria-hidden="true" size={22} strokeWidth={1.8} />
                  </span>
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-ink">
                      {title}
                    </span>
                    <span className="text-[15px] text-muted">
                      {description}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    size={20}
                    strokeWidth={1.8}
                    className="flex-none text-accent"
                  />
                </span>
              </button>
            ),
          )}
        </div>
        <p className="m-0 flex items-center gap-2.5 text-sm leading-snug text-muted">
          <span
            aria-hidden="true"
            className="inline-flex flex-none items-center gap-0.5 rounded-full bg-neutral px-1.5 py-1 text-accent"
          >
            <Paintbrush size={14} strokeWidth={1.8} />
            <Braces size={14} strokeWidth={1.8} />
          </span>
          <span>
            Vous pourrez changer d'avis à tout moment avec ce switch, en haut à
            droite.
          </span>
          <ArrowUpRight
            aria-hidden="true"
            size={16}
            strokeWidth={1.8}
            className="flex-none text-accent max-sm:hidden"
          />
        </p>
        <div className="flex justify-center">
          <button
            type="button"
            onClick={skip}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-0 bg-transparent px-4 text-[15px] font-medium text-muted underline underline-offset-4 hover:text-ink"
          >
            Passer
          </button>
        </div>
      </div>
      {/* Gally accueille le visiteur, posée sur le bord de la fenêtre. */}
      <span className="absolute top-0 right-6 sm:right-14">
        <GallySprite state="veille" />
      </span>
    </dialog>
  );
}
