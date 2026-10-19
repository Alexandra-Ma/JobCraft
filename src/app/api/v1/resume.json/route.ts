import { handleJson } from "@/api/http";
import { contentQuery } from "@/api/query";
import { getResume, toJsonResume } from "@/api/resources/resume";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handleJson(request, contentQuery, (query) =>
    toJsonResume(getResume(corpus, query)),
  );
}
