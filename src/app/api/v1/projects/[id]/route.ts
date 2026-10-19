import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getProject } from "@/api/resources/projects";
import { corpus } from "@/corpus";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/projects/[id]">,
) {
  const { id } = await params;
  return handle(request, contentQuery, (query) =>
    getProject(corpus, id, query),
  );
}
