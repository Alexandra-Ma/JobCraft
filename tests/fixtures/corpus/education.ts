import type { CorpusInput } from "../../../src/corpus/schema.ts";
import { fr, image } from "./helpers.ts";

export const education: CorpusInput["education"] = [
  {
    id: "titre-pro-developpeur-web",
    title: {
      fr: "Titre professionnel Développeur web et mobile",
      en: "Professional certification, Web and mobile developer",
    },
    school: {
      name: "L'IDEM",
      location: "Le Soler",
      logo: image("education/idem.png", fr("Logo de L'IDEM")),
    },
    year: 2022,
  },
  {
    id: "master-droit-europeen",
    title: {
      fr: "Master de droit européen, international et comparé",
      en: "Master's degree in European, international and comparative law",
    },
    school: {
      name: "Université Toulouse Capitole",
      location: "Toulouse",
      logo: image(
        "education/ut1.png",
        fr("Logo de l'Université Toulouse Capitole"),
      ),
    },
    year: 2013,
  },
];
