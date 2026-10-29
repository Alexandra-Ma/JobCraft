import {
  type CorpusInput,
  defaultSkillCategories,
} from "../../src/corpus/schema.ts";

/**
 * Le Corpus des fixtures, enrichi d'éléments et de champs privés qui contiennent tous
 * « fuite » : en retrouver un dans une réponse publique est une fuite.
 * Les éléments publics citent la Compétence privée, pour vérifier que la référence est retirée.
 * Une Catégorie de Compétences n'a que la Compétence privée : elle ne doit pas sortir non plus.
 */
export function withPrivateMarkers(corpus: CorpusInput): CorpusInput {
  const [experience, ...experiences] = corpus.experiences;
  const [project, ...projects] = corpus.projects;
  if (!experience || !project)
    throw new Error("Corpus sans Expérience ni Projet");
  return {
    ...corpus,
    contact: {
      ...corpus.contact,
      phone: "fuite-telephone",
      address: "fuite-adresse",
    },
    skillCategories: [
      ...(corpus.skillCategories ?? defaultSkillCategories()).map(
        (category) => ({
          ...category,
          aliases: [...(category.aliases ?? []), "fuite-synonyme-categorie"],
        }),
      ),
      {
        id: "fuite-categorie",
        label: { fr: "fuite catégorie" },
        nature: "skills",
      },
    ],
    skills: [
      ...corpus.skills.map((skill) => ({
        ...skill,
        aliases: ["fuite-synonyme"],
      })),
      {
        id: "fuite-competence",
        label: { fr: "fuite compétence" },
        category: "fuite-categorie",
        visibility: "prive",
      },
    ],
    experiences: [
      {
        ...experience,
        skills: [...experience.skills, "fuite-competence"],
        achievements: [{ fr: "fuite réalisation" }],
        titleVariants: [{ fr: "fuite intitulé", en: "fuite title" }],
      },
      ...experiences,
      {
        id: "fuite-experience",
        title: { fr: "fuite expérience" },
        employer: { name: "fuite employeur", location: "fuite lieu" },
        period: { start: "2030-01" },
        domain: "tech",
        missions: [{ fr: "fuite mission" }],
        skills: ["fuite-competence"],
        visibility: "prive",
      },
    ],
    education: [
      ...corpus.education,
      {
        id: "fuite-formation",
        title: { fr: "fuite formation" },
        school: { name: "fuite école", location: "fuite lieu" },
        year: 2030,
        visibility: "prive",
      },
    ],
    projects: [
      { ...project, skills: [...project.skills, "fuite-competence"] },
      ...projects,
      {
        ...project,
        id: "fuite-projet",
        title: { fr: "fuite projet" },
        setting: { experience: "fuite-experience" },
        featured: undefined,
        visibility: "prive",
      },
    ],
  };
}
