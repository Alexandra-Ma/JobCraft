import Link from "next/link";
import { annoncesToDealWithPath, newAnnoncePath } from "@/admin/sections";
import { Card } from "./card";

/** The home page's Annonces still to be dealt with (ADR 0009): how many, and a link. */
export function AnnoncesToDealWith({ count }: { count: number }) {
  return (
    <Card id="annonces-a-traiter" title="Annonces à traiter">
      <div className="px-4 py-4">
        {count === 0 ? (
          <p className="text-sm text-muted">
            Aucune Annonce à traiter.{" "}
            <Link href={newAnnoncePath} className="font-medium text-accent">
              En ajouter une
            </Link>
          </p>
        ) : (
          <Link
            href={annoncesToDealWithPath}
            className="flex items-baseline gap-2 font-medium text-accent"
          >
            <span className="text-3xl font-bold tabular-nums text-ink">
              {count}
            </span>
            {count === 1 ? "Annonce à traiter" : "Annonces à traiter"}
          </Link>
        )}
      </div>
    </Card>
  );
}
