import { beforeAll, describe, expect, it } from "vitest";
import { GET as listExperiences } from "@/app/api/v1/experiences/route";
import { GET as getOpenApi } from "@/app/api/v1/openapi.json/route";
import { GET as listProjects } from "@/app/api/v1/projects/route";
import { GET as listSkills } from "@/app/api/v1/skills/route";
import { answerUnrouted, prepareTriage } from "@/assistant/complet";
import type { ChatMessage, CompleteOptions, Engine } from "@/assistant/engine";
import {
  type Capabilities,
  minBufferSize,
  modelFor,
  recommendMode,
} from "@/assistant/mode";
import { acceptPapotage, repeats } from "@/assistant/papotage";
import {
  type TriageCatalog,
  triageCatalog,
  triagePrompt,
  triageSchema,
  validateTriage,
} from "@/assistant/triage";
import { routesFrom } from "@/lib/routes";
import { apiRequest } from "../api/request";

/** Le catalogue du tri, construit comme dans le navigateur : depuis la spec et les listes. */
let catalog: TriageCatalog;
beforeAll(async () => {
  const json = (response: Response) => response.json();
  const doc = await json(getOpenApi(apiRequest("/openapi.json")));
  catalog = triageCatalog(routesFrom(doc), {
    skills: await json(listSkills(apiRequest("/skills"))),
    experiences: await json(listExperiences(apiRequest("/experiences"))),
    projects: await json(listProjects(apiRequest("/projects"))),
  });
});

describe("tri : prompt et grammaire", () => {
  it("décrit chaque Route utile avec ses valeurs permises, sans les formats", () => {
    const prompt = triagePrompt(catalog);
    expect(prompt).toContain("- /experiences : Parcours professionnel");
    expect(prompt).toContain("suivi-maraudes (");
    expect(prompt).toContain("domain ∈ {");
    expect(prompt).not.toContain("/openapi.json");
    expect(prompt).not.toContain("/resume.json");
    expect(prompt).not.toContain("lang ∈");
  });

  it("propose refus, papotage, ou cv avec un schéma par Route", () => {
    const schema = triageSchema(catalog) as { anyOf: unknown[] };
    expect(schema.anyOf).toHaveLength(2 + catalog.length);
  });
});

describe("tri : validation par le code", () => {
  const validate = (output: object | string) =>
    validateTriage(
      typeof output === "string" ? output : JSON.stringify(output),
      catalog,
    );

  it("accepte une Route et des paramètres du catalogue", () => {
    expect(
      validate({
        kind: "cv",
        route: "/experiences",
        params: { domain: "legal" },
      }),
    ).toEqual({
      kind: "cv",
      view: { route: "/experiences", values: { domain: "legal" } },
    });
  });

  it("retire le <think></think> vide de Qwen3", () => {
    expect(validate('<think>\n\n</think>\n{"kind":"refus"}')).toEqual({
      kind: "refus",
    });
  });

  it("rejette une Route, un paramètre ou une valeur inconnus, et le JSON illisible", () => {
    expect(validate({ kind: "cv", route: "/salaire", params: {} })).toEqual({
      kind: "invalide",
    });
    expect(
      validate({ kind: "cv", route: "/contact", params: { lang: "en" } }),
    ).toEqual({ kind: "invalide" });
    expect(
      validate({
        kind: "cv",
        route: "/experiences",
        params: { domain: "espace" },
      }),
    ).toEqual({ kind: "invalide" });
    expect(validate("{kind: cv")).toEqual({ kind: "invalide" });
    expect(validate({ kind: "autre" })).toEqual({ kind: "invalide" });
  });

  it("une entité devinée par le modèle mène à « le CV n'en parle pas » (« As-tu travaillé chez Google ? »)", () => {
    expect(
      validate({
        kind: "cv",
        route: "/experiences/{id}",
        params: { id: "toulouse-metropole" },
      }),
    ).toEqual({
      kind: "absent",
      view: { route: "/experiences", values: {} },
    });
    expect(
      validate({ kind: "cv", route: "/projects", params: { skill: "react" } }),
    ).toEqual({ kind: "absent", view: { route: "/projects", values: {} } });
  });
});

describe("papotage", () => {
  it("laisse passer une réponse de chatte", () => {
    expect(
      acceptPapotage(
        "Oui, je connais des chats qui ronronnent et des chats qui veulent jouer à la pelote !",
      ),
    ).toContain("pelote");
  });

  it.each([
    ["Alexandra adore les chats.", "son nom"],
    ["Elle gagne 45 000 € par an.", "un montant"],
    ["Je fais 16 siestes par jour.", "un chiffre"],
    ["Regarde son CV, il est super.", "le CV"],
    ["Miaou ".repeat(60), "plus de 280 caractères"],
  ])("remplace « %s » par un texte fixe (%s)", (text) => {
    expect(acceptPapotage(text)).toBeNull();
  });

  it("repère une boucle du modèle (vue sur le banc)", () => {
    const loop =
      'Ah, une blague? Je me souviens de la blague de la chatte qui a dit : "Je me souviens de la blague de la chatte qui a dit...".';
    expect(repeats(loop)).toBe(true);
    expect(acceptPapotage(loop)).toBeNull();
    expect(
      repeats("Je dors, je mange, je dors encore, puis je ronronne."),
    ).toBe(false);
  });
});

describe("recommandation de mode", () => {
  const adapter = {
    shaderF16: true,
    maxBufferSize: 2 * minBufferSize,
    maxStorageBufferBindingSize: 2 * minBufferSize,
  };
  const capable: Capabilities = {
    adapter,
    mobile: false,
    deviceMemory: 16,
    saveData: false,
  };

  it("recommande le Mode Complet sur une machine capable, même si la mémoire est inconnue", () => {
    expect(recommendMode(capable)).toBe("complet");
    expect(recommendMode({ ...capable, deviceMemory: undefined })).toBe(
      "complet",
    );
  });

  it.each<[string, Partial<Capabilities>]>([
    ["sans WebGPU", { adapter: null }],
    ["sur mobile", { mobile: true }],
    ["avec peu de mémoire", { deviceMemory: 4 }],
    ["en économie de données", { saveData: true }],
    [
      "avec un adaptateur limité",
      {
        adapter: {
          shaderF16: true,
          maxBufferSize: 256 << 20,
          maxStorageBufferBindingSize: 128 << 20,
        },
      },
    ],
  ])("recommande le Mode Simple %s", (_, change) => {
    expect(recommendMode({ ...capable, ...change })).toBe("simple");
  });

  it("choisit la variante f16 si l'adaptateur la permet", () => {
    expect(modelFor({ ...adapter, shaderF16: true })).toBe(
      "Qwen3-1.7B-q4f16_1-MLC",
    );
    expect(modelFor({ ...adapter, shaderF16: false })).toBe(
      "Qwen3-1.7B-q4f32_1-MLC",
    );
  });
});

describe("question non routée en Mode Complet", () => {
  /** Un moteur qui répond d'après le prompt système reçu. */
  const engine = (
    triage: string,
    papotage = "",
  ): Engine & {
    calls: { messages: ChatMessage[]; options?: CompleteOptions }[];
  } => {
    const calls: { messages: ChatMessage[]; options?: CompleteOptions }[] = [];
    return {
      calls,
      load: async () => {},
      unload: async () => {},
      clearCache: async () => {},
      complete: async (messages, options) => {
        calls.push({ messages, options });
        return messages[0].content.startsWith("Tu es Gally")
          ? papotage
          : triage;
      },
    };
  };

  it("un refus ne fait appel au modèle qu'une fois, sous grammaire et à température nulle", async () => {
    const model = engine('{"kind":"refus"}');
    const answer = await answerUnrouted(
      model,
      prepareTriage(catalog),
      "Combien gagne Alexandra ?",
      "fr",
    );
    expect(answer).toEqual({ kind: "refus" });
    expect(model.calls).toHaveLength(1);
    expect(model.calls[0].options).toMatchObject({ temperature: 0 });
    expect(model.calls[0].options?.json).toBeDefined();
  });

  it("un papotage est demandé dans la langue du visiteur, puis filtré", async () => {
    const model = engine(
      '{"kind":"papotage"}',
      "Il fait beau pour une sieste.",
    );
    const answer = await answerUnrouted(
      model,
      prepareTriage(catalog),
      "What's the weather like today?",
      "en",
    );
    expect(answer).toEqual({
      kind: "papotage",
      text: "Il fait beau pour une sieste.",
    });
    expect(model.calls[1].messages[0].content).toContain("en anglais");
    expect(model.calls[1].messages).toHaveLength(2);

    const rejected = await answerUnrouted(
      engine('{"kind":"papotage"}', "Alexandra gagne bien sa vie."),
      prepareTriage(catalog),
      "Raconte-moi une blague",
      "fr",
    );
    expect(rejected).toEqual({ kind: "papotage", text: null });
  });
});
