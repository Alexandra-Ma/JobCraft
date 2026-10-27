import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getProject } from "@/api/resources/projects";
import { readPublicCorpus } from "@/corpus/store";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/projects/[id]">,
) {
  const corpus = readPublicCorpus();
  const { id } = await params;
  return handle(request, contentQuery, (query) =>
    getProject(corpus, id, query),
  );
}
