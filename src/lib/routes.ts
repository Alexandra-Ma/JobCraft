import { apiBasePath } from "@/api/openapi";

export type RouteParameter = {
  name: string;
  in: "path" | "query";
  required: boolean;
  description: string;
  options?: string[];
  defaultValue?: string;
  example?: string;
};

export type RouteInfo = {
  method: "GET";
  path: string;
  summary: string;
  parameters: RouteParameter[];
  /** Les formats de la réponse 200 (`application/json`, `application/yaml`…). */
  mediaTypes: string[];
};

/** Valeurs saisies pour les paramètres d'une Route ; une valeur vide n'est pas envoyée. */
export type ParameterValues = Record<string, string>;

type OpenApiParameter = {
  name: string;
  in: string;
  required?: boolean;
  description?: string;
  schema?: { enum?: unknown[]; default?: unknown; example?: unknown };
};

export type OpenApiDocument = {
  paths: Record<
    string,
    {
      get?: {
        summary?: string;
        parameters?: OpenApiParameter[];
        responses?: Record<string, { content?: Record<string, unknown> }>;
      };
    }
  >;
};

function toParameter(parameter: OpenApiParameter): RouteParameter | null {
  if (parameter.in !== "path" && parameter.in !== "query") return null;
  const { schema = {} } = parameter;
  return {
    name: parameter.name,
    in: parameter.in,
    required: parameter.required ?? false,
    description: parameter.description ?? "",
    options: schema.enum?.map(String),
    defaultValue:
      schema.default === undefined ? undefined : String(schema.default),
    example: schema.example === undefined ? undefined : String(schema.example),
  };
}

/** Les Routes appelables et leurs paramètres, telles que les décrit la spec OpenAPI. */
export function routesFrom(doc: OpenApiDocument): RouteInfo[] {
  return Object.entries(doc.paths).flatMap(([path, operations]) =>
    operations.get
      ? [
          {
            method: "GET" as const,
            path,
            summary: operations.get.summary ?? "",
            parameters: (operations.get.parameters ?? []).flatMap((p) => {
              const parameter = toParameter(p);
              return parameter ? [parameter] : [];
            }),
            mediaTypes: Object.keys(
              operations.get.responses?.["200"]?.content ?? {},
            ),
          },
        ]
      : [],
  );
}

/** Valeurs de départ : l'exemple de la spec pour un paramètre de chemin, rien sinon. */
export function initialValues(route: RouteInfo): ParameterValues {
  return Object.fromEntries(
    route.parameters
      .filter((parameter) => parameter.in === "path")
      .map((parameter) => [parameter.name, parameter.example ?? ""]),
  );
}

/** Chemin à appeler sous `/api/v1`, paramètres de chemin et de requête compris. */
export function requestPath(route: RouteInfo, values: ParameterValues): string {
  let path = route.path;
  const search = new URLSearchParams();
  for (const parameter of route.parameters) {
    const value = values[parameter.name] ?? "";
    if (parameter.in === "path") {
      path = path.replace(`{${parameter.name}}`, encodeURIComponent(value));
    } else if (value !== "") {
      search.set(parameter.name, value);
    }
  }
  const query = search.toString();
  return `${apiBasePath}${path}${query ? `?${query}` : ""}`;
}
