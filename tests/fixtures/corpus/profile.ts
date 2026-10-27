import type { CorpusInput } from "../../../src/corpus/schema.ts";

export const profile: CorpusInput["profile"] = {
  name: "Alexandra Masvidal",
  title: { fr: "Développeuse frontend", en: "Frontend developer" },
  location: "Perpignan",
  photo: {
    // Photo factice, à remplacer par la vraie.
    src: "/images/profile/alex.png",
    alt: {
      fr: "Portrait d'Alexandra Masvidal",
      en: "Portrait of Alexandra Masvidal",
    },
  },
  tagline: {
    fr: "Je fais le lien entre besoins métier et solutions techniques.",
    en: "I bridge business needs and technical solutions.",
  },
  summary: {
    fr: "Développeuse frontend (React, Next.js, TypeScript) avec plus de trois ans d'expérience sur des produits SaaS et des applications web et mobiles. Issue du droit et de la gestion immobilière, je fais le lien entre besoins métier et solutions techniques.",
    en: "Frontend developer (React, Next.js, TypeScript) with over three years of experience on SaaS products and web and mobile applications. With a background in law and property management, I bridge business needs and technical solutions.",
  },
};
