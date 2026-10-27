import { handle } from "@/api/http";
import { experiencesQuery, listExperiences } from "@/api/resources/experiences";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, experiencesQuery(corpus), (query) => ({
    body: listExperiences(corpus, query),
  }));
}
