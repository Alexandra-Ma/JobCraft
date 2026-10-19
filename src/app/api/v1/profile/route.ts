import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getProfile } from "@/api/resources/profile";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handle(request, contentQuery, (query) => ({
    body: getProfile(corpus, query),
  }));
}
