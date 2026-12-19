"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { coverTextStore } from "@/corpus/cover-text-store";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { cancelCoverText, trackCoverText } from "@/generator/cover-background";
import { runCoverGeneration } from "@/generator/cover-generate";
import { providerFromEnv } from "@/generator/provider-from-env";
import { annonceTextOf, coverMaterialOf } from "./cover-material";
import { type FormState, savedLineBreaks } from "./form";
import { requireSession } from "./session";

/** The submit button that asks for the message to be written, not only saved. */
const writeMessage = "write-message";

const textOf = (formData: FormData, name: string) => {
  const raw = formData.get(name);
  return typeof raw === "string" ? savedLineBreaks(raw.trim()) : undefined;
};

/**
 * Saves the Précisions of a Candidature and its message as edited by hand; asked by
 * « Rédiger le message », starts its writing in the background (ADR 0005), from what
 * was just saved.
 */
export async function saveCoverTextsAction(
  candidatureId: number,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const precisions = textOf(formData, "precisions") ?? "";
  const message = textOf(formData, "message");
  const values = { precisions, ...(message === undefined ? {} : { message }) };
  const refused = (errors: Record<string, string>): FormState => ({
    submission,
    values,
    errors,
  });

  const candidatures = candidatureStore();
  const candidature = candidatures.get(candidatureId);
  if (!candidature) return refused({ "": "Cette Candidature n'existe plus." });
  if (candidature.type === "transmission") {
    return refused({ "": "Une Transmission n'a ni lettre ni message." });
  }
  if (candidature.status !== "a-envoyer") {
    return refused({
      "": "La Candidature n'est plus « à envoyer » : ses textes ne changent plus.",
    });
  }
  if (message === "") {
    return refused({ message: "Le message ne peut pas être vide." });
  }
  candidatures.savePrecisions(candidatureId, precisions);
  const texts = coverTextStore();
  if (message !== undefined) {
    const saved = texts.saveText(candidatureId, "message", message);
    if (!saved.ok && saved.refusal === "running") {
      return refused({
        "": "Le message est en cours de rédaction : il se modifie ensuite.",
      });
    }
  }
  if (formData.get("intent") !== writeMessage) {
    refresh();
    return { submission, values, saved: true };
  }

  const choice = providerFromEnv();
  if ("unavailable" in choice) return refused({ "": choice.unavailable });
  const annonce =
    candidature.annonceId === undefined
      ? undefined
      : annonceStore().get(candidature.annonceId);
  if (!annonceTextOf(annonce) && precisions === "") {
    return refused({
      precisions:
        "Sans texte d'Annonce, les Précisions sont nécessaires : dites à qui vous écrivez et pourquoi.",
    });
  }
  const cv = candidature.cv ? cvStore().get(candidature.cv.id) : undefined;
  const material = coverMaterialOf(
    "message",
    { ...candidature, precisions },
    annonce,
    cv,
  );
  if (!material) {
    return refused({ "": "Une Transmission n'a ni lettre ni message." });
  }
  const started = texts.start(candidatureId, "message");
  if (!started.ok) {
    return refused({
      "":
        started.refusal === "running"
          ? "Le message est déjà en cours de rédaction."
          : "La Candidature n'est plus « à envoyer » : ses textes ne changent plus.",
    });
  }
  const { provider } = choice;
  // Runs after the response: the page shows the writing under way meanwhile.
  after(() =>
    trackCoverText(candidatureId, "message", (signal) =>
      runCoverGeneration(
        candidatureId,
        corpusStore().readComplete(),
        material,
        provider,
        coverTextStore(),
        signal,
      ),
    ),
  );
  refresh();
  return { submission, values, saved: true };
}

/** Cancels the writing of the message under way. */
export async function cancelMessageAction(candidatureId: number) {
  await requireSession();
  cancelCoverText(coverTextStore(), candidatureId, "message");
  refresh();
}
