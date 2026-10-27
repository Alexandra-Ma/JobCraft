import type { CorpusInput } from "../../../src/corpus/schema.ts";

/** Pas de numéro de téléphone : l'API est publique. */
export const contact: CorpusInput["contact"] = {
  email: "alexandra@mv-dev.fr",
  links: [
    {
      id: "gitlab",
      label: "GitLab",
      url: "https://gitlab.com/AlexandraMasvidal",
    },
    {
      id: "github",
      label: "GitHub",
      url: "https://github.com/Alexandra-Ma",
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      url: "https://www.linkedin.com/in/alexandra-masvidal",
    },
  ],
};
