import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getResume } from "@/api/resources/resume";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handle(request, contentQuery, (query) => ({
    body: getResume(corpus, query),
  }));
}
