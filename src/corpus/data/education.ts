import type { CorpusInput } from "../schema";

export const education: CorpusInput["education"] = [
  {
    id: "titre-pro-developpeur-web",
    title: {
      fr: "Titre professionnel Développeur web et mobile",
      en: "Professional certification, Web and mobile developer",
    },
    school: { name: "L'IDEM", location: "Le Soler" },
    year: 2022,
  },
  {
    id: "master-droit-europeen",
    title: {
      fr: "Master de droit européen, international et comparé",
      en: "Master's degree in European, international and comparative law",
    },
    school: { name: "Université Toulouse Capitole", location: "Toulouse" },
    year: 2013,
  },
];
