import { Code } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ApiExplorer } from "@/components/api-explorer";
import { HabillageChoice } from "@/components/habillage-choice";
import { HabillageSwitch } from "@/components/habillage-switch";
import { ThemeToggle } from "@/components/theme-toggle";
import { getPublicCorpus } from "@/corpus/cached";
import type { PublicCorpus } from "@/corpus/schema";
import { repositoryUrl, siteHeaderClass } from "@/site";

/**
 * En développement, une empreinte du Corpus : la modifier re-rend cette page,
 * et l'Aperçu rappelle l'API pour afficher les nouvelles données sans recharger.
 */
function corpusVersion(corpus: PublicCorpus): string | undefined {
  if (process.env.NODE_ENV !== "development") return undefined;
  const text = JSON.stringify(corpus);
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return hash.toString(36);
}

export default async function Home() {
  const corpus = await getPublicCorpus();
  return (
    // Contenu centré, à la largeur des maquettes : le fond, lui, couvre tout l'écran.
    <div className="mx-auto flex min-h-dvh w-full max-w-360 flex-col">
      <a
        href="#apercu"
        className="sr-only rounded-full bg-brand px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Aller à l'Aperçu
      </a>
      <header
        className={`${siteHeaderClass} flex min-h-[72px] flex-wrap items-center justify-between gap-4 px-4 sm:px-10 print:hidden`}
      >
        {/* En Portfolio, l'identité n'apparaît qu'une fois la bannière repliée. */}
        <div className="site-identity flex items-center gap-3">
          {/* Décorative : le nom suit juste à côté. */}
          <Image
            src={corpus.profile.photo.src}
            alt=""
            width={32}
            height={32}
            preload
            className="size-8 rounded-full bg-neutral object-cover"
          />
          <span className="site-name text-lg font-semibold">
            Alexandra Masvidal
          </span>
        </div>
        <div className="flex items-center gap-2">
          <HabillageSwitch />
          {/* Le sélecteur de langue du Portfolio, rendu ici par l'explorateur. */}
          <div id="header-lang" className="contents" />
          <a
            href={repositoryUrl}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-surface px-3 text-sm font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line)] sm:px-[18px]"
          >
            <Code aria-hidden="true" size={16} strokeWidth={1.8} />
            <span className="max-sm:sr-only">Voir le code</span>
          </a>
          <ThemeToggle />
        </div>
      </header>
      <ApiExplorer dataVersion={corpusVersion(corpus)} />
      {/* Transparence : la source d'inspiration et l'outil qui a aidé à construire le site. */}
      <footer className="border-t border-line-soft px-4 py-6 text-center text-sm text-muted sm:px-10 print:hidden">
        <p className="m-0">
          Inspiré du CV en ligne de{" "}
          <a
            href="https://pierreburel.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted underline underline-offset-2 hover:text-ink"
          >
            Pierre Burel
            <span className="sr-only"> (nouvel onglet)</span>
          </a>
          , construit en collaboration avec{" "}
          <a
            href="https://claude.com/claude-code"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted underline underline-offset-2 hover:text-ink"
          >
            Claude Code
            <span className="sr-only"> (nouvel onglet)</span>
          </a>
          .
        </p>
        <p className="mt-2 mb-0">
          <Link
            href="/mentions-legales"
            className="text-muted underline underline-offset-2 hover:text-ink"
          >
            Mentions légales et confidentialité
          </Link>
        </p>
      </footer>
      <HabillageChoice />
    </div>
  );
}
