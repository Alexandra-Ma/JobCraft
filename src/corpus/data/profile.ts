import type { CorpusInput } from "../schema";

export const profile: CorpusInput["profile"] = {
  name: "Alexandra Masvidal",
  title: { fr: "Développeuse frontend" },
  location: "Perpignan",
  photo: {
    // Photo factice, à remplacer par la vraie.
    src: "/images/profile/alex.png",
    alt: { fr: "Portrait d'Alexandra Masvidal" },
  },
  tagline: {
    fr: "Je fais le lien entre besoins métier et solutions techniques.",
  },
  summary: {
    fr: "Développeuse frontend (React, Next.js, TypeScript) avec plus de trois ans d'expérience sur des produits SaaS et des applications web et mobiles. Issue du droit et de la gestion immobilière, je fais le lien entre besoins métier et solutions techniques.",
  },
};
