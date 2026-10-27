import Ajv2020 from "ajv/dist/2020";
import { buildOpenApiDocument } from "@/api/openapi";
import { readPublicCorpus } from "@/corpus/store";

const document = buildOpenApiDocument(readPublicCorpus());
const ajv = new Ajv2020({ strict: false, validateSchema: false });
ajv.addSchema(document, "openapi");

const pointer = (segment: string) =>
  segment.replaceAll("~", "~0").replaceAll("/", "~1");

/** Vérifie qu'un corps de réponse respecte le schéma déclaré dans la spec OpenAPI. */
export function assertConformsToSpec(
  path: string,
  status: number,
  mediaType: string,
  body: unknown,
) {
  const ref = `openapi#/paths/${pointer(path)}/get/responses/${status}/content/${pointer(mediaType)}/schema`;
  const validate = ajv.getSchema(ref);
  if (!validate) throw new Error(`Aucun schéma déclaré pour ${ref}`);
  if (!validate(body)) {
    throw new Error(
      `Réponse non conforme à la spec (${path} ${status}) : ${ajv.errorsText(validate.errors)}`,
    );
  }
}
