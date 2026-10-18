import { jsonResponse } from "@/api/http";
import { defaultLang } from "@/api/lang";
import { toProfile } from "@/api/resources/profile";
import { corpus } from "@/corpus";

export function GET() {
  return jsonResponse(toProfile(corpus, defaultLang));
}
