import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { type HTMLElement, parse } from "node-html-parser";
import { z } from "zod";

/** What the page of an Annonce gave: its text, and what JSON-LD says of it. */
export type AnnoncePage = {
  text: string;
  extraction: "json-ld" | "page-text";
  title?: string;
  company?: string;
  postedAt?: string;
  /** The Date limite, from `validThrough`. */
  deadline?: string;
};

export type AnnonceFetch =
  | { ok: true; page: AnnoncePage }
  | { ok: false; reason: string };

/** Below this, the page text is a cookie banner or a login wall, not an offer. */
const minimumText = 300;

/** Text of HTML: the blocks on their own lines, the blank runs folded. */
function textOf(element: HTMLElement): string {
  return element.structuredText
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

const htmlToText = (html: string) => textOf(parse(html));

const jobPostingSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  datePosted: z.string().optional(),
  validThrough: z.string().optional(),
  hiringOrganization: z
    .union([z.string(), z.object({ name: z.string().optional() })])
    .optional(),
});

/** Every object of a JSON-LD block: arrays and `@graph` unfolded. */
function* nodes(value: unknown): Generator<unknown> {
  if (Array.isArray(value)) {
    for (const item of value) yield* nodes(item);
  } else if (value && typeof value === "object") {
    yield value;
    if ("@graph" in value) yield* nodes(value["@graph"]);
  }
}

const isJobPosting = (node: unknown) =>
  node !== null &&
  typeof node === "object" &&
  "@type" in node &&
  [node["@type"]].flat().includes("JobPosting");

/** The `JobPosting` of the page (schema.org, made for Google Jobs), if it has one. */
function jobPosting(root: HTMLElement): AnnoncePage | undefined {
  for (const script of root.querySelectorAll(
    'script[type="application/ld+json"]',
  )) {
    let data: unknown;
    try {
      data = JSON.parse(script.rawText);
    } catch {
      continue;
    }
    for (const node of nodes(data)) {
      if (!isJobPosting(node)) continue;
      const posting = jobPostingSchema.safeParse(node);
      if (!posting.success || !posting.data.description) continue;
      const {
        title,
        description,
        datePosted,
        validThrough,
        hiringOrganization,
      } = posting.data;
      const company =
        typeof hiringOrganization === "string"
          ? hiringOrganization
          : hiringOrganization?.name;
      const day = datePosted?.slice(0, 10);
      const deadline = validThrough?.slice(0, 10);
      return {
        // Some sites escape the HTML of the description once more.
        text: htmlToText(
          description.includes("&lt;") ? parse(description).text : description,
        ),
        extraction: "json-ld",
        ...(title?.trim() ? { title: title.trim() } : {}),
        ...(company?.trim() ? { company: company.trim() } : {}),
        ...(day && z.iso.date().safeParse(day).success
          ? { postedAt: day }
          : {}),
        ...(deadline && z.iso.date().safeParse(deadline).success
          ? { deadline }
          : {}),
      };
    }
  }
  return undefined;
}

/** The main text of the page: `main` or `article` if any, without what is not content. */
function mainText(root: HTMLElement): string {
  for (const noise of root.querySelectorAll(
    "script, style, noscript, template, svg, nav, header, footer, aside, form",
  )) {
    noise.remove();
  }
  const main =
    root.querySelector("main") ??
    root.querySelector("article") ??
    root.querySelector("body") ??
    root;
  return textOf(main);
}

/**
 * Reads an Annonce in the HTML of its page: the JSON-LD `JobPosting` first, then the
 * main text. `undefined` when neither looks like an offer: the text must be pasted.
 */
export function extractAnnonce(html: string): AnnoncePage | undefined {
  const root = parse(html);
  const posting = jobPosting(root);
  if (posting && posting.text.length >= minimumText) return posting;
  const text = mainText(root);
  return text.length >= minimumText
    ? { text, extraction: "page-text" }
    : undefined;
}

/**
 * The link of the offer itself. A LinkedIn search or collection names the offer open
 * beside its results by `currentJobId`; its page is the list, not the offer.
 */
export function annonceLink(link: string): string {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return link;
  }
  const host = url.hostname.toLowerCase();
  const job = url.searchParams.get("currentJobId");
  const onLinkedIn = host === "linkedin.com" || host.endsWith(".linkedin.com");
  if (!onLinkedIn || !url.pathname.startsWith("/jobs/") || !job) return link;
  if (!/^\d+$/.test(job)) return link;
  return `${url.origin}/jobs/view/${job}/`;
}

/** Loopback, private, link-local, shared, multicast or reserved: not on the web. */
export function isPrivateAddress(address: string): boolean {
  const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped?.[1]) return isPrivateAddress(mapped[1]);
  if (isIP(address) === 4) {
    const [a = 0, b = 0] = address.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }
  const ip = address.toLowerCase();
  return (
    ip === "::" ||
    ip === "::1" ||
    /^f[cd]/.test(ip) ||
    /^fe[89ab]/.test(ip) ||
    ip.startsWith("ff")
  );
}

type Resolve = (hostname: string) => Promise<string[]>;

const resolveAll: Resolve = async (hostname) =>
  (await lookup(hostname, { all: true })).map((entry) => entry.address);

const timeout = 10_000;
const maximumSize = 2_000_000;
const maximumRedirects = 3;

const cannotRead =
  "Cette page ne se lit pas : collez le texte de l'Annonce à la place.";

/** Refuses what is not an http(s) address on the public web. */
async function checkUrl(url: URL, resolve: Resolve): Promise<string | null> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return "Seuls les liens http et https sont acceptés.";
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  try {
    addresses = isIP(hostname) ? [hostname] : await resolve(hostname);
  } catch {
    return "Ce site est introuvable : vérifiez le lien.";
  }
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    return "Ce lien ne mène pas à un site public.";
  }
  return null;
}

/** The body as text, stopped beyond the maximum size. */
async function readCapped(response: Response): Promise<string | null> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maximumSize) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/**
 * Fetches the page of an Annonce from the server, with safeguards: http(s) only, no
 * private or local address (checked again at each redirect), 10 s and 2 MB at most.
 * When the page cannot be read (blocked, empty, login wall), says to paste the text.
 */
export async function fetchAnnonce(
  link: string,
  options: { fetch?: typeof fetch; resolve?: Resolve } = {},
): Promise<AnnonceFetch> {
  const get = options.fetch ?? fetch;
  const resolve = options.resolve ?? resolveAll;
  let url: URL;
  try {
    url = new URL(annonceLink(link).trim());
  } catch {
    return { ok: false, reason: "Ce lien n'est pas une adresse web." };
  }
  const signal = AbortSignal.timeout(timeout);
  try {
    for (let redirects = 0; ; redirects++) {
      const refused = await checkUrl(url, resolve);
      if (refused) return { ok: false, reason: refused };
      const response = await get(url, {
        redirect: "manual",
        signal,
        headers: { accept: "text/html" },
      });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        if (redirects >= maximumRedirects) {
          return { ok: false, reason: cannotRead };
        }
        url = new URL(location, url);
        continue;
      }
      if (!response.ok) return { ok: false, reason: cannotRead };
      const html = await readCapped(response);
      if (html === null) {
        return {
          ok: false,
          reason: "Cette page est trop lourde : collez le texte de l'Annonce.",
        };
      }
      const page = extractAnnonce(html);
      return page ? { ok: true, page } : { ok: false, reason: cannotRead };
    }
  } catch {
    return {
      ok: false,
      reason: signal.aborted
        ? "Cette page met trop de temps à répondre : collez le texte de l'Annonce."
        : cannotRead,
    };
  }
}
