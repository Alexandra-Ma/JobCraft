import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getProfile } from "@/api/resources/profile";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, contentQuery, (query) => ({
    body: getProfile(corpus, query),
  }));
}
