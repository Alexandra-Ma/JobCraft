import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getExperience } from "@/api/resources/experiences";
import { corpus } from "@/corpus";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/experiences/[id]">,
) {
  const { id } = await params;
  return handle(request, contentQuery, (query) =>
    getExperience(corpus, id, query),
  );
}
