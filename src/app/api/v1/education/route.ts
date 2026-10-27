import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { listEducation } from "@/api/resources/education";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, contentQuery, (query) => ({
    body: listEducation(corpus, query),
  }));
}
