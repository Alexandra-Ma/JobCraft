import Link from "next/link";
import {
  annoncesFromSearchesPath,
  newSearchPath,
  searchesPath,
} from "@/admin/sections";
import { Card } from "./card";

const shortDay = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Paris",
});

/**
 * The home page's last daily search: how many Annonces it found, when, and the
 * Plateformes that refused it.
 */
export function FoundBySearches({
  lastRun,
  today,
}: {
  /** The last daily search, if one ran: its day (`YYYY-MM-DD`), its Annonces, its errors. */
  lastRun?: { day: string; created: number; errors: string[] };
  today: string;
}) {
  if (!lastRun) {
    return (
      <Card id="recherches" title="Recherches">
        <p className="px-4 py-4 text-sm text-muted">
          Aucune recherche faite pour l'instant.{" "}
          <Link href={newSearchPath} className="font-medium text-accent">
            Créer un Profil de recherche
          </Link>
        </p>
      </Card>
    );
  }
  const when =
    lastRun.day === today
      ? "aujourd'hui"
      : `le ${shortDay.format(new Date(`${lastRun.day}T12:00:00`))}`;
  return (
    <Card id="recherches" title="Recherches">
      <div className="space-y-2 px-4 py-4">
        <Link
          href={annoncesFromSearchesPath}
          className="flex items-baseline gap-2 font-medium text-accent"
        >
          <span className="text-3xl font-bold tabular-nums text-ink">
            {lastRun.created}
          </span>
          {lastRun.created === 1
            ? `nouvelle Annonce ${when}`
            : `nouvelles Annonces ${when}`}
        </Link>
        {lastRun.errors.map((error) => (
          <p key={error} className="m-0 text-sm text-error">
            {error}{" "}
            <Link href={searchesPath} className="font-medium">
              Voir les Profils de recherche
            </Link>
          </p>
        ))}
      </div>
    </Card>
  );
}
