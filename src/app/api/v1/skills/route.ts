import { handle } from "@/api/http";
import { listSkills, skillsQuery } from "@/api/resources/skills";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, skillsQuery, (query) => ({
    body: listSkills(corpus, query),
  }));
}
