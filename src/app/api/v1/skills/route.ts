import { handle } from "@/api/http";
import { listSkills, skillsQuery } from "@/api/resources/skills";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handle(request, skillsQuery, (query) => ({
    body: listSkills(corpus, query),
  }));
}
