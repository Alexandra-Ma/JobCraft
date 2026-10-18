import { jsonResponse } from "@/api/http";
import { buildOpenApiDocument } from "@/api/openapi";

export function GET() {
  return jsonResponse(buildOpenApiDocument());
}
