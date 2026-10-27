import { handleJson } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getResume, toJsonResume } from "@/api/resources/resume";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handleJson(request, contentQuery, (query) =>
    toJsonResume(getResume(corpus, query)),
  );
}
