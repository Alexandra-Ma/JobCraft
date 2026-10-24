import type { Lang } from "@/api/lang";
import type { EducationList } from "@/api/resources/education";
import { monogram } from "@/lib/monogram";

const titles: Record<Lang, string> = { fr: "Formation", en: "Education" };

export function EducationView({
  list,
  lang,
}: {
  list: EducationList;
  lang: Lang;
}) {
  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none">
      <h1 className="m-0 text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-[44px] portfolio:text-[clamp(2.375rem,1.7rem+2.6vw,4.5rem)] portfolio:leading-none portfolio:font-extrabold portfolio:tracking-[-0.045em]">
        {titles[lang]}
      </h1>
      <ul className="m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
        {list.data.map((entry, index) => (
          <li
            key={entry.id}
            className={`flex gap-5 rounded-[20px] p-6 ${
              index === 0 ? "bg-accent-soft" : "bg-page"
            }`}
          >
            {entry.school.logo ? (
              // biome-ignore lint/performance/noImgElement: petit logo affiché à taille fixe, sans optimisation utile
              <img
                src={entry.school.logo.url}
                alt={entry.school.logo.alt}
                width={44}
                height={44}
                className="size-11 shrink-0 self-start rounded-xl bg-white object-contain p-1.5 shadow-[0_0_0_1px_var(--line)]"
              />
            ) : (
              <span
                role="img"
                aria-label={`Logo ${entry.school.name}`}
                className="inline-flex size-11 shrink-0 items-center self-start justify-center rounded-xl bg-surface text-sm font-bold text-ink shadow-[0_0_0_1px_var(--line)]"
              >
                {monogram(entry.school.name)}
              </span>
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <span className="font-mono text-sm text-accent">
                {entry.year}
              </span>
              <h2 className="m-0 text-lg leading-snug font-semibold">
                {entry.title}
              </h2>
              <p className="m-0 text-sm text-muted">
                {entry.school.name} · {entry.school.location}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </article>
  );
}
