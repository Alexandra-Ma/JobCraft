import { handle } from "@/api/http";
import {
  listSkillCategories,
  skillCategoriesQuery,
} from "@/api/resources/skill-categories";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, skillCategoriesQuery, (query) => ({
    body: listSkillCategories(corpus, query),
  }));
}
