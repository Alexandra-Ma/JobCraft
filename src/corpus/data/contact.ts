import type { CorpusInput } from "../schema";

/** Pas de numéro de téléphone : l'API est publique. */
export const contact: CorpusInput["contact"] = {
  email: "contact@mv-dev.com",
  links: [
    {
      id: "gitlab",
      label: "GitLab",
      url: "https://gitlab.com/AlexandraMasvidal",
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      url: "https://www.linkedin.com/in/alexandra-masvidal",
    },
  ],
};
