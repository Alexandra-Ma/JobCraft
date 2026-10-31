import { Send } from "lucide-react";
import Link from "next/link";
import {
  candidaturesPath,
  settingsPath,
  toRelancePath,
} from "@/admin/sections";
import {
  type CandidatureRow,
  candidatureLabel,
  daysWithoutNews,
} from "@/corpus/candidature-store";
import { Card } from "./card";
import { LinkCard } from "./link-card";

/** At most this many on the home page; the Liste, filtered, holds the others. */
const shown = 5;

/**
 * The home page's Candidatures to follow up (ticket 09): without news for the threshold
 * of the Réglages or more, the longest waiting first, each a link to its page.
 */
export function ToRelance({
  candidatures,
  threshold,
}: {
  candidatures: CandidatureRow[];
  threshold: number;
}) {
  return (
    <Card
      id="a-relancer"
      title="À relancer"
      aside={
        candidatures.length > shown ? (
          <Link href={toRelancePath} className="font-medium text-accent">
            Tout voir
          </Link>
        ) : undefined
      }
    >
      <div className="space-y-2 px-4 py-4">
        {candidatures.length === 0 ? (
          <p className="text-sm text-muted">
            Aucune Candidature à relancer : aucune n'attend depuis {threshold}
            &nbsp;jours ou plus (
            <Link href={settingsPath} className="font-medium text-accent">
              seuil des Réglages
            </Link>
            ).
          </p>
        ) : (
          <ul className="m-0 list-none space-y-2 p-0">
            {candidatures.slice(0, shown).map((candidature) => {
              const days = daysWithoutNews(candidature) ?? 0;
              return (
                <li key={candidature.id}>
                  <LinkCard
                    href={`${candidaturesPath}/${candidature.id}`}
                    icon={Send}
                    title={candidatureLabel(candidature)}
                    detail={`${days} jour${days > 1 ? "s" : ""} sans nouvelle`}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
