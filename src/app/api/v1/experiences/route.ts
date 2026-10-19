import { handle } from "@/api/http";
import { experiencesQuery, listExperiences } from "@/api/resources/experiences";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handle(request, experiencesQuery, (query) => ({
    body: listExperiences(corpus, query),
  }));
}
