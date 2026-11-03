import Link from "next/link";
import type { Attention } from "@/admin/corpus-state";
import { orphanSkillsPath } from "@/admin/sections";
import { Card } from "./card";

function PrivateMark({ item }: { item: Attention }) {
  return item.private ? (
    <span className="ml-2 rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted">
      privé
    </span>
  ) : null;
}

function Heading({
  id,
  title,
  count,
}: {
  id: string;
  title: string;
  count: number;
}) {
  return (
    <h3
      id={id}
      className="flex items-baseline justify-between gap-3 font-semibold"
    >
      {title}
      <span className="text-sm font-medium tabular-nums text-muted">
        {count}
      </span>
    </h3>
  );
}

/**
 * Ce qui demande de l'attention dans le Corpus, chaque élément avec un lien pour le
 * corriger ; un message court quand il n'y a rien à signaler.
 */
export function CorpusState({
  provisional,
  orphanSkills,
}: {
  provisional: Attention[];
  orphanSkills: Attention[];
}) {
  const total = provisional.length + orphanSkills.length;
  return (
    <Card
      id="etat-du-corpus"
      title="État du Corpus"
      aside={total === 0 ? "tout est en ordre" : `${total} à revoir`}
    >
      {total === 0 ? (
        <p className="px-4 py-4 text-muted">
          Rien à signaler : aucun Projet provisoire, aucune Compétence
          orpheline.
        </p>
      ) : (
        <div className="divide-y divide-line-soft">
          <div className="space-y-2 px-4 py-4">
            <Heading
              id="projets-provisoires"
              title="Projets provisoires"
              count={provisional.length}
            />
            {provisional.length === 0 ? (
              <p className="text-sm text-muted">Aucun.</p>
            ) : (
              <ul
                aria-labelledby="projets-provisoires"
                className="m-0 list-none space-y-1 p-0 text-sm"
              >
                {provisional.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className="font-medium text-accent">
                      {item.label}
                    </Link>
                    <PrivateMark item={item} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-2 px-4 py-4">
            <Heading
              id="competences-orphelines"
              title="Compétences orphelines"
              count={orphanSkills.length}
            />
            {orphanSkills.length === 0 ? (
              <p className="text-sm text-muted">Aucune.</p>
            ) : (
              <>
                <p className="text-xs text-muted">
                  Citées par aucune Expérience ni aucun Projet. Les langues et
                  les compétences métier n'en sont jamais.
                </p>
                <ul
                  aria-labelledby="competences-orphelines"
                  className="m-0 flex list-none flex-wrap gap-1.5 p-0"
                >
                  {orphanSkills.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className="inline-flex min-h-8 items-center rounded-full bg-neutral px-3 text-sm font-medium text-ink no-underline hover:bg-accent-soft hover:text-accent"
                      >
                        {item.label}
                        {item.private ? " (privée)" : ""}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  href={orphanSkillsPath}
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-accent"
                >
                  Les rattacher ou les retirer →
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
