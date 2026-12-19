import { describe, expect, it } from "vitest";
import { nextStep } from "@/admin/candidature-next-step";

const base = { cv: "ready", canGenerate: true, toFollowUp: false } as const;
const send = { kind: "status", status: "envoyee", label: "Marquer envoyée" };
const generate = { kind: "generate", label: "Générer un CV" };

describe("the next step of a Candidature", () => {
  it("to send, with its CV: mark it sent", () => {
    const step = nextStep({ ...base, status: "a-envoyer" });
    expect(step.title).toBe("Envoyer la Candidature");
    expect(step.primary).toEqual(send);
    expect(step.secondary).toEqual([]);
    expect(step.answers).toEqual([]);
  });

  it.each([
    "none",
    "failed",
  ] as const)("to send, CV %s, one can be written: write it first, sending stays beside", (cv) => {
    const step = nextStep({ ...base, status: "a-envoyer", cv });
    expect(step.primary).toEqual(generate);
    expect(step.secondary).toEqual([send]);
  });

  it.each([
    "none",
    "failed",
  ] as const)("to send, CV %s, none can be written: mark it sent", (cv) => {
    const step = nextStep({
      ...base,
      status: "a-envoyer",
      cv,
      canGenerate: false,
    });
    expect(step.primary).toEqual(send);
    expect(step.secondary).toEqual([]);
  });

  it("to send, its CV being written: no full button, sending stays beside", () => {
    const step = nextStep({ ...base, status: "a-envoyer", cv: "writing" });
    expect(step.title).toBe("CV en cours de rédaction");
    expect(step.primary).toBeUndefined();
    expect(step.secondary).toEqual([send]);
  });

  it.each([
    "envoyee",
    "relancee",
  ] as const)("%s: follow it up, or note its answer", (status) => {
    const step = nextStep({ ...base, status });
    expect(step.title).toBe("En attente d'une réponse");
    expect(step.followUp).toBe(false);
    expect(step.primary).toEqual({ kind: "relance", label: "Relancer" });
    expect(step.answers.map((answer) => answer.label)).toEqual([
      "Entretien",
      "Offre",
      "Refusée",
    ]);
  });

  it("beyond the threshold: the title changes, not the buttons", () => {
    const waiting = nextStep({ ...base, status: "envoyee" });
    const late = nextStep({ ...base, status: "envoyee", toFollowUp: true });
    expect(late.title).toBe("À relancer");
    expect(late.followUp).toBe(true);
    expect(late.primary).toEqual(waiting.primary);
    expect(late.answers).toEqual(waiting.answers);
  });

  it("interview: an offer, or a refusal beside", () => {
    const step = nextStep({ ...base, status: "entretien" });
    expect(step.primary).toEqual({
      kind: "status",
      status: "offre",
      label: "Offre reçue",
    });
    expect(step.secondary.map((action) => action.label)).toEqual(["Refusée"]);
  });

  it.each([
    "refusee",
    "offre",
    "abandonnee",
  ] as const)("%s: closed, no button", (status) => {
    const step = nextStep({ ...base, status, toFollowUp: true });
    expect(step.title).toBe("Candidature close");
    expect(step.followUp).toBe(false);
    expect(step.primary).toBeUndefined();
    expect(step.secondary).toEqual([]);
    expect(step.answers).toEqual([]);
  });
});
