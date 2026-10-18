import {
  type SimpleIcon,
  siCss,
  siDocker,
  siExpress,
  siGit,
  siGraphql,
  siHtml5,
  siJavascript,
  siMongodb,
  siMui,
  siMysql,
  siNextdotjs,
  siNodedotjs,
  siPostgresql,
  siReact,
  siSass,
  siSentry,
  siSymfony,
  siTailwindcss,
  siTraefikproxy,
  siTypescript,
  siVitest,
  siZod,
} from "simple-icons";

/** Logo d'une Compétence, par identifiant : un choix de présentation, absent de l'API. */
const icons: Record<string, SimpleIcon> = {
  nextjs: siNextdotjs,
  react: siReact,
  "react-native": siReact,
  typescript: siTypescript,
  javascript: siJavascript,
  html: siHtml5,
  css: siCss,
  sass: siSass,
  tailwindcss: siTailwindcss,
  mui: siMui,
  zod: siZod,
  twig: siSymfony,
  nodejs: siNodedotjs,
  express: siExpress,
  symfony: siSymfony,
  graphql: siGraphql,
  mysql: siMysql,
  postgresql: siPostgresql,
  mongodb: siMongodb,
  git: siGit,
  docker: siDocker,
  traefik: siTraefikproxy,
  vitest: siVitest,
  sentry: siSentry,
};

function monogram(label: string): string {
  const letters = label.replace(/[^\p{L}\p{N} ]/gu, "").trim();
  const words = letters.split(/\s+/);
  return (
    words.length > 1 ? `${words[0]?.[0]}${words[1]?.[0]}` : letters.slice(0, 2)
  ).toUpperCase();
}

/** Pastille ronde : le logo de la techno, ou à défaut un monogramme. */
export function SkillBadge({
  id,
  label,
  size = 28,
}: {
  id: string;
  label: string;
  size?: number;
}) {
  const icon = icons[id];
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-page font-mono text-[10px] text-accent shadow-[0_0_0_1px_var(--line-soft)]"
    >
      {icon ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width={size * 0.5}
          height={size * 0.5}
          fill="currentColor"
        >
          <path d={icon.path} />
        </svg>
      ) : (
        monogram(label)
      )}
    </span>
  );
}
