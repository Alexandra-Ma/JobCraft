import { handle } from "@/api/http";
import { listProjects, projectsQuery } from "@/api/resources/projects";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, projectsQuery(corpus), (query) => ({
    body: listProjects(corpus, query),
  }));
}
