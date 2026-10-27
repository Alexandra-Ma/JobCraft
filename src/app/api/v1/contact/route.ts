import { handle } from "@/api/http";
import { contactQuery, getContact } from "@/api/resources/contact";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  const corpus = readPublicCorpus();
  return handle(request, contactQuery, () => ({ body: getContact(corpus) }));
}
