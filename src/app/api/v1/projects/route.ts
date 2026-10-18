import { handle } from "@/api/http";
import { listProjects, projectsQuery } from "@/api/resources/projects";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handle(request, projectsQuery, (query) => ({
    body: listProjects(corpus, query),
  }));
}
