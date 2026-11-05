/** A Plateforme: where an Annonce is published, known by the domains of its links. */
export type Plateforme = { id: number; name: string; domains: string[] };

/** The Plateformes the list starts with (ticket 12): the most common job sites. */
export const firstPlateformes: Omit<Plateforme, "id">[] = [
  { name: "LinkedIn", domains: ["linkedin.com"] },
  { name: "Welcome to the Jungle", domains: ["welcometothejungle.com"] },
  { name: "Indeed", domains: ["indeed.com", "indeed.fr"] },
  { name: "France Travail", domains: ["francetravail.fr", "pole-emploi.fr"] },
  { name: "APEC", domains: ["apec.fr"] },
  { name: "Hellowork", domains: ["hellowork.com"] },
  { name: "Jooble", domains: ["jooble.org"] },
];

/** Lower case, without accents: « linkedin » is « LinkedIn ». */
export const foldName = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** The host of a link, without `www.`; `undefined` for what is not a web address. */
export function hostOf(link: string): string | undefined {
  try {
    const url = new URL(link.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url.hostname.toLowerCase().replace(/^www\./, "") || undefined;
  } catch {
    return undefined;
  }
}

/** The Plateforme a link belongs to, by its domain (subdomains included). */
export function plateformeOf<P extends Pick<Plateforme, "domains">>(
  plateformes: P[],
  link: string,
): P | undefined {
  const host = hostOf(link);
  if (!host) return undefined;
  return plateformes.find((plateforme) =>
    plateforme.domains.some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    ),
  );
}
