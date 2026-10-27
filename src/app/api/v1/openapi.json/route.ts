import { z } from "zod";
import { handleJson } from "@/api/http";
import { buildOpenApiDocument } from "@/api/openapi";
import { readPublicCorpus } from "@/corpus/store";

export function GET(request: Request) {
  // Lire la requête rend la Route dynamique : la spec suit le Corpus, qui change sans redéploiement.
  return handleJson(request, z.object({}), () =>
    buildOpenApiDocument(readPublicCorpus()),
  );
}
