import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { listEducation } from "@/api/resources/education";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handle(request, contentQuery, (query) => ({
    body: listEducation(corpus, query),
  }));
}
