"use client";

import { ArrowUpRight, Copy, Mail } from "lucide-react";
import { useState } from "react";
import { siGitlab } from "simple-icons";
import type { Lang } from "@/api/lang";
import type { Contact } from "@/api/resources/contact";
import { Fait } from "./fait";

const linkIcons: Record<string, string> = { gitlab: siGitlab.path };

const texts = {
  fr: {
    title: "Me contacter",
    write: "Écrire un e-mail",
    copied: "Adresse copiée",
    copy: "Copier l'adresse",
    elsewhere: "Ailleurs",
  },
  en: {
    title: "Contact me",
    write: "Send an email",
    copied: "Address copied",
    copy: "Copy the address",
    elsewhere: "Elsewhere",
  },
} as const;

export function ContactView({
  contact,
  lang,
}: {
  contact: Contact;
  lang: Lang;
}) {
  const t = texts[lang];
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(contact.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <article className="flex flex-col gap-8 rounded-3xl bg-surface p-6 shadow-[0_0_0_1px_var(--line-soft)] sm:p-14 portfolio:rounded-none portfolio:bg-transparent portfolio:p-0 portfolio:shadow-none">
      <div className="flex flex-col gap-3">
        <h1 className="m-0 text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-[44px] portfolio:text-[clamp(2.375rem,1.7rem+2.6vw,4.5rem)] portfolio:leading-none portfolio:font-extrabold portfolio:tracking-[-0.045em]">
          {t.title}
        </h1>
        <Fait
          id="contact/email"
          as="p"
          className="m-0 font-mono text-lg break-all text-accent sm:text-2xl"
        >
          {contact.email}
        </Fait>
      </div>

      <div className="flex flex-wrap gap-3">
        <a
          href={`mailto:${contact.email}`}
          className="inline-flex min-h-13 items-center gap-2 rounded-full bg-accent px-6 font-semibold text-on-accent no-underline hover:bg-accent-hover"
        >
          <Mail aria-hidden="true" size={18} strokeWidth={1.8} />
          {t.write}
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-13 cursor-pointer items-center gap-2 rounded-full bg-neutral px-6 font-semibold text-ink"
        >
          <Copy aria-hidden="true" size={18} strokeWidth={1.8} />
          <span aria-live="polite">{copied ? t.copied : t.copy}</span>
        </button>
      </div>

      {contact.links.length > 0 ? (
        <section
          aria-labelledby="contact-links"
          className="flex flex-col gap-3"
        >
          <h2 id="contact-links" className="m-0 text-lg font-semibold">
            {t.elsewhere}
          </h2>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {contact.links.map((link) => (
              <li key={link.id}>
                <a
                  href={link.url}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-page px-4 font-medium text-ink no-underline shadow-[0_0_0_1px_var(--line-soft)] hover:text-accent"
                >
                  {linkIcons[link.id] ? (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      width={16}
                      height={16}
                      fill="currentColor"
                    >
                      <path d={linkIcons[link.id]} />
                    </svg>
                  ) : null}
                  {link.label}
                  <ArrowUpRight
                    aria-hidden="true"
                    size={16}
                    strokeWidth={1.8}
                  />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}
