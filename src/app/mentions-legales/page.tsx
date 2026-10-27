import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getPublicCorpus } from "@/corpus/cached";
import { repositoryUrl } from "@/site";

export const metadata: Metadata = {
  title: "Mentions légales et confidentialité — Alexandra Masvidal",
  description:
    "Éditrice, hébergeur et données traitées par le CV en ligne d'Alexandra Masvidal.",
};

const linkClass = "text-brand underline underline-offset-2 hover:text-ink";

/**
 * Une seule page pour les mentions légales et la confidentialité : le site ne collecte
 * aucune donnée personnelle, une politique séparée n'aurait presque rien à dire.
 */
export default async function MentionsLegales() {
  const { email } = (await getPublicCorpus()).contact;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-10 sm:px-10">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium text-muted no-underline hover:text-ink"
      >
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.8} />
        Retour au CV
      </Link>

      <main className="mt-6 space-y-10 leading-relaxed [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-semibold [&_p]:my-3 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6">
        <h1 className="text-3xl font-bold">
          Mentions légales et confidentialité
        </h1>

        <section aria-labelledby="mentions">
          <h2 id="mentions">Mentions légales</h2>

          <h3>Éditrice</h3>
          <p>
            Ce site est édité à titre personnel et non professionnel par
            Alexandra Masvidal, directrice de la publication. Contact :{" "}
            <a href={`mailto:${email}`} className={linkClass}>
              {email}
            </a>
            .
          </p>
          <p>
            Conformément à l'article 6, III, 2 de la loi n° 2004-575 du 21 juin
            2004 pour la confiance dans l'économie numérique, l'adresse
            personnelle de l'éditrice n'est pas publiée ; elle est connue de
            l'hébergeur.
          </p>

          <h3>Hébergement</h3>
          <p>
            Infomaniak Network SA, rue Eugène-Marziano 25, 1227 Les Acacias
            (GE), Suisse —{" "}
            <a href="https://www.infomaniak.com" className={linkClass}>
              infomaniak.com
            </a>
            .
          </p>

          <h3>Propriété intellectuelle</h3>
          <p>
            Les textes, la photo et l'illustration de Gally sont la propriété
            d'Alexandra Masvidal. Le code source est consultable sur{" "}
            <a href={repositoryUrl} className={linkClass}>
              le dépôt du projet
            </a>
            .
          </p>
        </section>

        <section aria-labelledby="confidentialite">
          <h2 id="confidentialite">Confidentialité</h2>
          <p>
            Ce site ne demande aucun compte, n'a pas de formulaire et ne dépose
            aucun cookie. Aucune donnée permettant de vous identifier n'est
            collectée.
          </p>

          <h3>Mesure d'audience</h3>
          <p>
            Les visites sont comptées avec{" "}
            <a href="https://umami.is" className={linkClass}>
              Umami
            </a>
            , un outil de mesure sans cookie. Il enregistre la page vue, le site
            de provenance, le type de navigateur, de système et d'appareil, le
            pays, ainsi que quelques actions sur l'interface (Habillage, Rendu
            ou langue choisis, Route consultée, utilisation de Gally). Votre
            adresse IP n'est pas conservée et le texte de vos questions à Gally
            n'est jamais transmis. Ces statistiques anonymes servent uniquement
            à améliorer le site ; elles ne sont ni revendues ni croisées avec
            d'autres données.
          </p>

          <h3>Préférences enregistrées dans votre navigateur</h3>
          <p>
            Pour vous éviter de refaire vos choix, le site garde dans le
            stockage local de votre navigateur le thème clair ou sombre,
            l'Habillage, le Rendu et le mode de Gally. Ces informations ne
            quittent pas votre appareil ; vous pouvez les effacer depuis les
            réglages de votre navigateur.
          </p>

          <h3>Gally en mode Complet</h3>
          <p>
            Si vous activez le mode Complet de Gally, le modèle de langage est
            téléchargé depuis Hugging Face et GitHub, puis exécuté entièrement
            dans votre navigateur : vos questions ne sont envoyées à aucun
            serveur. Ce téléchargement, comme toute requête web, transmet votre
            adresse IP à ces services. Le modèle reste en cache sur votre
            appareil ; Gally propose de le supprimer.
          </p>

          <h3>Vos droits</h3>
          <p>
            Pour toute question sur ces informations, écrivez à{" "}
            <a href={`mailto:${email}`} className={linkClass}>
              {email}
            </a>
            . Vous pouvez aussi adresser une réclamation à la{" "}
            <a href="https://www.cnil.fr/fr/plaintes" className={linkClass}>
              CNIL
            </a>
            .
          </p>
        </section>

        <p className="text-sm text-muted">Mise à jour : 24 octobre 2026.</p>
      </main>
    </div>
  );
}
