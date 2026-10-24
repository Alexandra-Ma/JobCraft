import type { Metadata } from "next";
import { IBM_Plex_Mono, Schibsted_Grotesk } from "next/font/google";
import Script from "next/script";
import { habillageScript } from "@/lib/habillage";
import { themeScript } from "@/lib/theme";
import { siteOrigin } from "@/site";
import "./globals.css";
// Le changement d'Habillage animé : Biome ne connaît pas les pseudo-éléments `::view-transition-*`.
import "./view-transitions.css";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

/** Mesure d'audience sans cookie : chargée seulement si un site Umami est configuré. */
const umamiWebsiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;

const title = "Alexandra Masvidal — Développeuse frontend";
const description =
  "Le CV d'Alexandra Masvidal, développeuse frontend, présenté comme une API documentée et réellement appelable.";

/** The share image comes from `opengraph-image.tsx`; this is the text that goes with it. */
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title,
  description,
  openGraph: {
    type: "profile",
    locale: "fr_FR",
    url: "/",
    siteName: "Alexandra Masvidal",
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${schibsted.variable} ${plexMono.variable} antialiased`}
      // `data-theme` et `data-habillage` sont posés par les scripts ci-dessous avant l'hydratation.
      suppressHydrationWarning
    >
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script statique, sans donnée externe
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: script statique, sans donnée externe
          dangerouslySetInnerHTML={{ __html: habillageScript }}
        />
      </head>
      <body className="min-h-dvh font-sans">
        {children}
        {umamiWebsiteId ? (
          <Script
            src="https://cloud.umami.is/script.js"
            data-website-id={umamiWebsiteId}
            data-domains="alexandra.mv-dev.fr"
            strategy="afterInteractive"
          />
        ) : null}
      </body>
    </html>
  );
}
