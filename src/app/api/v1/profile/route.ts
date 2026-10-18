import { respond } from "@/api/http";
import { defaultLang } from "@/api/lang";
import { toProfile } from "@/api/resources/profile";
import { corpus } from "@/corpus";

export function GET(request: Request) {
  return respond(request, toProfile(corpus, defaultLang));
}
