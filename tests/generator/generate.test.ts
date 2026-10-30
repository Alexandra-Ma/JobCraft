import { describe, expect, it } from "vitest";
import { openCvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import type { CvSource } from "@/generator/cv";
import { generateCv } from "@/generator/generate";
import { demoProvider, scriptedProvider } from "@/generator/provider";

const corpus = () => corpusStore().readComplete();
const store = () => openCvStore(corpusStore().connection());
const cible = {
  title: "Développeuse React",
  keywords: ["React", "Kubernetes"],
  company: "Malt",
};
const source: CvSource = { kind: "cible", cible };

const draft = () => ({
  title: corpus().profile.title.fr,
  summary: { text: "Profil.", facts: ["profile/summary"] },
  experiences: [],
  skills: ["react"],
  education: [],
  keywords: [{ term: "React", facts: ["skills/react"] }],
});

describe("Génération d'un CV", () => {
  it("enregistre le CV, son rapport et le modèle, et le note au Journal", async () => {
    const { provider, requests } = scriptedProvider([draft()]);

    const id = await generateCv(corpus(), source, provider, store());

    const cv = store().get(id);
    expect(cv).toMatchObject({
      name: "Malt · Développeuse React",
      status: "draft",
      generation: "done",
      model: "scripted",
      source: { kind: "cible", cible },
    });
    expect(cv?.report?.gaps).toEqual(["Kubernetes"]);
    expect(
      store()
        .journal(id)
        .map((event) => event.type),
    ).toEqual(["generation-started", "generation-done"]);
    // The ATS rules are the system prompt; the Corpus goes by Faits.
    expect(requests[0]?.system).toContain("Règle absolue : rien n'est inventé");
    expect(requests[0]?.context).toContain("experiences/elloha/missions/0");
    expect(requests[0]?.content).toContain("Kubernetes");
  });

  it("réessaie une fois une sortie invalide, en disant pourquoi", async () => {
    const { provider, requests } = scriptedProvider([{ title: 3 }, draft()]);

    const id = await generateCv(corpus(), source, provider, store());

    expect(store().get(id)?.generation).toBe("done");
    expect(requests[1]?.previousError).toBeDefined();
  });

  it("échoue après deux sorties invalides, ou si le fournisseur échoue", async () => {
    const invalid = scriptedProvider([{}, {}]).provider;
    const broken = scriptedProvider([]).provider;

    const first = await generateCv(corpus(), source, invalid, store());
    const second = await generateCv(corpus(), source, broken, store());

    expect(store().get(first)?.generation).toBe("failed");
    expect(store().get(second)?.generation).toBe("failed");
    expect(store().journal(second).at(-1)?.type).toBe("generation-failed");
  });

  it("le fournisseur de démonstration fait un CV que la fusion n'a rien à corriger", async () => {
    const id = await generateCv(corpus(), source, demoProvider, store());

    const cv = store().get(id);
    expect(cv?.generation).toBe("done");
    expect(cv?.report?.removed).toEqual([]);
    expect(cv?.content?.sections.map((section) => section.kind)).toEqual([
      "experience",
      "skills",
      "education",
      "languages",
    ]);
  });

  it("supprime un CV avec sa Cible et son Journal, sans toucher aux autres", async () => {
    const kept = await generateCv(corpus(), source, demoProvider, store());
    const removed = await generateCv(corpus(), source, demoProvider, store());
    const db = corpusStore().connection();
    const count = (sql: string) =>
      Object.values(db.prepare(sql).get(removed) ?? {})[0];

    store().remove(removed);

    expect(store().get(removed)).toBeUndefined();
    expect(count("SELECT COUNT(*) FROM journal WHERE cv_id = ?")).toBe(0);
    expect(store().get(kept)?.generation).toBe("done");
    expect(store().journal(kept).length).toBeGreaterThan(0);
  });
});
