"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { annonceStore } from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import {
  type CoverTextKind,
  coverTextKinds,
  coverTextStore,
} from "@/corpus/cover-text-store";
import { cvStore } from "@/corpus/cv-store";
import { settingsStore } from "@/corpus/settings-store";
import { corpusStore } from "@/corpus/store";
import { cancelCoverText, trackCoverText } from "@/generator/cover-background";
import { runCoverGeneration } from "@/generator/cover-generate";
import { providerFromEnv } from "@/generator/provider-from-env";
import { annonceTextOf, coverMaterialOf } from "./cover-material";
import { type FormState, savedLineBreaks } from "./form";
import { requireSession } from "./session";

/** The submit buttons that ask for a text to be written, not only saved. */
const writeIntents: Record<string, CoverTextKind> = {
  "write-letter": "letter",
  "write-message": "message",
};

const names: Record<CoverTextKind, { the: string; The: string }> = {
  letter: { the: "la lettre", The: "La lettre" },
  message: { the: "le message", The: "Le message" },
};

const locked =
  "La Candidature n'est plus « à envoyer » : ses textes ne changent plus. Repassez-la à « à envoyer » pour les corriger.";

/** The longest instruction given for one version of a text. */
const maxInstruction = 500;

const textOf = (formData: FormData, name: string) => {
  const raw = formData.get(name);
  return typeof raw === "string" ? savedLineBreaks(raw.trim()) : undefined;
};

/**
 * Saves the Précisions of a Candidature and its letter and message as edited by hand;
 * asked by « Rédiger… » or « Régénérer », starts the writing of one of them in the
 * background (ADR 0005), from what was just saved. Written again, a text is replaced:
 * no history. The instruction typed for this version goes with it, and is not kept.
 */
export async function saveCoverTextsAction(
  candidatureId: number,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const precisions = textOf(formData, "precisions") ?? "";
  // The box is only shown for an answer to an Annonce.
  const viaIntermediary = formData.get("viaIntermediary") === "true";
  const typed = coverTextKinds.flatMap((kind) => {
    const text = textOf(formData, kind);
    return text === undefined ? [] : [{ kind, text }];
  });
  const values = {
    precisions,
    viaIntermediary: viaIntermediary ? "true" : "",
    ...Object.fromEntries(typed.map(({ kind, text }) => [kind, text])),
  };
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
  if (candidature.status !== "a-envoyer") return refused({ "": locked });
  const empty = typed.find(({ text }) => text === "");
  if (empty) {
    return refused({
      [empty.kind]: `${names[empty.kind].The} ne peut pas être vide.`,
    });
  }
  candidatures.savePrecisions(candidatureId, precisions);
  candidatures.saveViaIntermediary(candidatureId, viaIntermediary);
  const texts = coverTextStore();
  for (const { kind, text } of typed) {
    const saved = texts.saveText(candidatureId, kind, text);
    if (!saved.ok && saved.refusal === "running") {
      return refused({
        "": `${names[kind].The} est en cours de rédaction : il se modifie ensuite.`,
      });
    }
  }
  const intent = formData.get("intent");
  const kind = typeof intent === "string" ? writeIntents[intent] : undefined;
  if (!kind) {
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
  const instruction = (textOf(formData, `$instruction-${kind}`) ?? "").slice(
    0,
    maxInstruction,
  );
  const cv = candidature.cv ? cvStore().get(candidature.cv.id) : undefined;
  const material = coverMaterialOf(
    kind,
    { ...candidature, precisions, viaIntermediary },
    annonce,
    cv,
  );
  if (!material) {
    return refused({ "": "Une Transmission n'a ni lettre ni message." });
  }
  const started = texts.start(candidatureId, kind);
  if (!started.ok) {
    return refused({
      "":
        started.refusal === "running"
          ? `${names[kind].The} est déjà en cours de rédaction.`
          : locked,
    });
  }
  const { provider } = choice;
  // The Réglages as they are now: they hold for the writings to come.
  const settings = settingsStore().read();
  const voice = {
    instructions: settings.writingInstructions,
    models: [settings.modelLetter1, settings.modelLetter2],
  };
  // Runs after the response: the page shows the writing under way meanwhile.
  after(() =>
    trackCoverText(candidatureId, kind, (signal) =>
      runCoverGeneration(
        candidatureId,
        corpusStore().readComplete(),
        { ...material, ...(instruction ? { instruction } : {}) },
        provider,
        coverTextStore(),
        signal,
        voice,
      ),
    ),
  );
  refresh();
  return { submission, values, saved: true };
}

/** Cancels the writing of a text under way. */
export async function cancelCoverTextAction(
  candidatureId: number,
  kind: CoverTextKind,
) {
  await requireSession();
  cancelCoverText(coverTextStore(), candidatureId, kind);
  refresh();
}
