import { describe, expect, it } from "vitest";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import {
  cancelGeneration,
  recoverInterrupted,
  track,
} from "@/generator/background";
import type { CvSource } from "@/generator/cv";
import { defaultName, runGeneration } from "@/generator/generate";
import type { Provider } from "@/generator/provider";

const corpus = () => corpusStore().readComplete();
const store = () => openCvStore(corpusStore().connection());
const cible = { title: "Développeuse React", keywords: ["React"] };
const source: CvSource = { kind: "cible", cible };

const draft = () => ({
  title: corpus().profile.title.fr,
  summary: { text: "Profil.", facts: ["profile/summary"] },
  experiences: [],
  skills: ["react"],
  education: [],
  keywords: [{ term: "React", facts: ["skills/react"] }],
});

/** A Provider that answers when told to, or never: to act while it « writes ». */
function heldProvider() {
  let release: () => void = () => {};
  const provider: Provider = {
    generate: (request) =>
      new Promise((resolve, reject) => {
        request.signal?.addEventListener("abort", () =>
          reject(new Error("annulée")),
        );
        release = () =>
          resolve({
            output: draft(),
            model: "held",
            inputTokens: 1,
            outputTokens: 1,
          });
      }),
  };
  return { provider, release: () => release() };
}

describe("Génération en arrière-plan", () => {
  it("écrit chaque étape, puis le CV", async () => {
    const { provider, release } = heldProvider();
    const id = store().start(source, defaultName(source));

    const running = track(id, (signal) =>
      runGeneration(id, corpus(), source, provider, store(), signal),
    );
    await Promise.resolve();
    expect(store().get(id)).toMatchObject({
      generation: "running",
      step: "writing",
    });
    release();
    await running;

    expect(store().get(id)).toMatchObject({
      generation: "done",
      step: "report",
    });
  });

  it("annule une génération en cours : elle le reste, même si le fournisseur répond", async () => {
    const { provider, release } = heldProvider();
    const id = store().start(source, defaultName(source));
    const running = track(id, (signal) =>
      runGeneration(id, corpus(), source, provider, store(), signal),
    );
    await Promise.resolve();

    expect(cancelGeneration(store(), id)).toBe(true);
    release();
    await running;

    expect(store().get(id)?.generation).toBe("cancelled");
    expect(store().get(id)?.content).toBeUndefined();
    expect(
      store()
        .journal(id)
        .map((event) => event.type),
    ).toEqual(["generation-started", "generation-cancelled"]);
    // Only a generation still running can be cancelled.
    expect(cancelGeneration(store(), id)).toBe(false);
  });

  it("au démarrage, une génération que le processus ne mène pas passe en échec", () => {
    const id = store().start(source, defaultName(source));
    globalThis.cvGenerationsRecovered = undefined;

    recoverInterrupted(store());

    expect(store().get(id)?.generation).toBe("failed");
    expect(store().failure(id)).toContain("redémarré");
  });

  it("relance une génération échouée pour la même Cible", async () => {
    const id = store().start(source, defaultName(source));
    store().fail(id, "Panne");

    store().restart(id);
    const { provider, release } = heldProvider();
    const running = track(id, (signal) =>
      runGeneration(id, corpus(), source, provider, store(), signal),
    );
    release();
    await running;

    expect(store().get(id)?.generation).toBe("done");
  });
});
