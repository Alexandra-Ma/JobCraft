import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getSkill } from "@/api/resources/skills";
import { readPublicCorpus } from "@/corpus/store";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/skills/[id]">,
) {
  const corpus = readPublicCorpus();
  const { id } = await params;
  return handle(request, contentQuery, (query) => getSkill(corpus, id, query));
}
