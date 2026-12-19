import { coverTextStore } from "@/corpus/cover-text-store";
import { cvStore } from "@/corpus/cv-store";

/** Where every writing stands, CV and texts of the Candidatures, for the live follow-up. */
export const generationStates = () => ({
  cvs: cvStore().states(),
  texts: coverTextStore().states(),
});
