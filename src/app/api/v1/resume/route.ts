import { handle } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getResume } from "@/api/resources/resume";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, contentQuery, (query) => ({
    body: getResume(corpus, query),
  }));
}
