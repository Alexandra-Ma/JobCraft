import { handle } from "@/api/http";
import { contactQuery, getContact } from "@/api/resources/contact";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return handle(request, contactQuery, () => ({ body: getContact(corpus) }));
}
