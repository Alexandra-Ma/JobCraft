"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import {
  type AnnonceRow,
  annonceStatusLabels,
  annonceStore,
  deadStatuses,
} from "@/corpus/annonce-store";
import { candidatureStore } from "@/corpus/candidature-store";
import { cvsDir, removeCvFiles } from "@/corpus/cv-files";
import { cvStore } from "@/corpus/cv-store";
import { corpusStore } from "@/corpus/store";
import { analyzeAnnonce } from "@/generator/annonce-analysis";
import { annonceLink, fetchAnnonce } from "@/generator/annonce-page";
import { cancelGeneration, track } from "@/generator/background";
import {
  type Annonce,
  annonceSchema,
  type CvSource,
  cibleSchema,
} from "@/generator/cv";
import { cvCatalog } from "@/generator/cv-catalog";
import { applyEdit, cvEditSchema, unknownFacts } from "@/generator/cv-edit";
import { factIndex } from "@/generator/facts";
import { freezeCv } from "@/generator/freeze";
import { defaultName, runGeneration } from "@/generator/generate";
import { plateformeOf } from "@/generator/plateforme";
import { postedAgo } from "@/generator/posted-ago";
import type { Provider } from "@/generator/provider";
import { providerFromEnv } from "@/generator/provider-from-env";
import { cvUsagesOf } from "./candidature-usages";
import type { DeleteState } from "./collection-actions";
import { type FormState, fieldErrors, formToObject } from "./form";
import { annoncesPath } from "./sections";
import { requireSession } from "./session";
import { doneParams } from "./usages";

export type CibleFormState = {
  values?: { title: string; keywords: string; company: string };
  errors?: Record<string, string>;
};

const emptyAnnonce: AnnonceFormState["values"] = {
  text: "",
  url: "",
  plateforme: "",
  extraction: "pasted",
  title: "",
  company: "",
  postedAt: "",
  deadline: "",
  keywords: "",
};

/** The Annonce form: pasted (or its link), then its detected fields checked. */
export type AnnonceFormState = {
  step: "paste" | "review";
  values: {
    text: string;
    url: string;
    plateforme: string;
    extraction: Annonce["extraction"];
    title: string;
    company: string;
    postedAt: string;
    deadline: string;
    keywords: string;
  };
  errors?: Record<string, string>;
  /**
   * The same job at the same company on the same Plateforme, already saved: told
   * before saving anyway (ADR 0009).
   */
  similar?: { id: number; label: string };
  /**
   * The Annonce already saved with the same link, when generating: Alexandra chooses
   * to write the CV for it as it is, or with her corrections.
   */
  known?: { id: number; label: string };
};

const text = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

/** One per line, or separated by commas. */
const splitKeywords = (text: string) =>
  text
    .split(/[\n,]/)
    .map((keyword) => keyword.trim())
    .filter(Boolean);

const errorsOf = (issues: { path: PropertyKey[]; message: string }[]) =>
  Object.fromEntries(
    issues.map((issue) => [String(issue.path[0]), issue.message]),
  );

/** Runs the generation after the response (ADR 0005): the page follows it live. */
function inBackground(cvId: number, source: CvSource, provider: Provider) {
  after(() =>
    track(cvId, (signal) =>
      runGeneration(
        cvId,
        corpusStore().readComplete(),
        source,
        provider,
        cvStore(),
        signal,
      ),
    ),
  );
}

/** Starts a CV for the Cible typed in the form, and opens it while it is written. */
export async function generateCvAction(
  _previous: CibleFormState,
  formData: FormData,
): Promise<CibleFormState> {
  await requireSession();
  const values = {
    title: text(formData, "title"),
    keywords: text(formData, "keywords"),
    company: text(formData, "company"),
  };
  const cible = cibleSchema.safeParse({
    title: values.title,
    keywords: splitKeywords(values.keywords),
    ...(values.company.trim() ? { company: values.company } : {}),
  });
  if (!cible.success) {
    return { values, errors: errorsOf(cible.error.issues) };
  }
  const unavailable = launch({ kind: "cible", cible: cible.data });
  return { values, errors: { "": unavailable } };
}

/**
 * Starts the CV and opens it while it is written; returns only when no Provider can
 * write it, with why. `savedAnnonce`: the Annonce already saved it is written for.
 * `started`: what to do with the CV as soon as it exists.
 */
function launch(
  source: CvSource,
  savedAnnonce?: number,
  started?: (cvId: number) => void,
): string {
  const choice = providerFromEnv();
  if ("unavailable" in choice) return choice.unavailable;
  const id = cvStore().start(source, defaultName(source), savedAnnonce);
  started?.(id);
  inBackground(id, source, choice.provider);
  // The list and the count in the navigation show the new CV.
  refresh();
  redirect(`/admin/cv/${id}`);
}

/**
 * Reads the Annonce pasted, or fetches it from its link (the pasted text wins), then
 * asks the Provider for its job, company, date and keywords. What the page says in
 * JSON-LD wins over the Provider. Alexandra checks the fields before generating.
 */
async function readAnnonce(
  previous: AnnonceFormState,
  formData: FormData,
): Promise<AnnonceFormState> {
  const pasted = text(formData, "text").trim();
  const url = annonceLink(text(formData, "url").trim());
  const values = { ...previous.values, text: pasted, url };
  const paste = (errors: Record<string, string>): AnnonceFormState => ({
    step: "paste",
    values,
    errors,
  });
  if (!pasted && !url) {
    return paste({ text: "Collez le texte de l'Annonce, ou donnez son lien." });
  }
  if (url && !annonceSchema.shape.url.safeParse(url).success) {
    return paste({ url: "Ce lien n'est pas une adresse web." });
  }
  let page: Awaited<ReturnType<typeof fetchAnnonce>> | undefined;
  if (!pasted) {
    page = await fetchAnnonce(url);
    if (!page.ok) return paste({ url: page.reason });
  }
  const annonceText = page?.ok ? page.page.text : pasted;
  const choice = providerFromEnv();
  if ("unavailable" in choice) return paste({ "": choice.unavailable });
  let detected: Awaited<ReturnType<typeof analyzeAnnonce>>;
  try {
    detected = await analyzeAnnonce(annonceText, choice.provider);
  } catch (error) {
    console.error(error);
    return paste({
      "": "L'analyse de l'Annonce a échoué : réessayez, ou passez par une Cible.",
    });
  }
  const known = page?.ok ? page.page : undefined;
  return {
    step: "review",
    values: {
      text: annonceText,
      url,
      plateforme:
        (url && plateformeOf(cvStore().plateformes(), url)?.name) || "",
      extraction: known?.extraction ?? "pasted",
      title: known?.title ?? detected.title,
      company: known?.company ?? detected.company ?? "",
      // What the page says, then a date the Annonce gives, then « 3 days ago » (LinkedIn).
      postedAt:
        known?.postedAt ?? detected.postedAt ?? postedAgo(annonceText) ?? "",
      deadline: known?.deadline ?? "",
      keywords: detected.keywords.join("\n"),
    },
  };
}

/**
 * The Annonce form, in two steps: « Analyser » (pasted or by link), then « Générer le
 * CV » or « Enregistrer l'Annonce » once its fields are checked; « Recommencer » goes
 * back to an empty form.
 */
export async function annonceFormAction(
  previous: AnnonceFormState,
  formData: FormData,
): Promise<AnnonceFormState> {
  await requireSession();
  switch (text(formData, "intent")) {
    case "generate":
      return generateFromAnnonce(previous, formData, false);
    case "generate-anyway":
      return generateFromAnnonce(previous, formData, true);
    case "generate-known":
      return generateFromAnnonce(previous, formData, false, "as-is");
    case "generate-known-corrected":
      return generateFromAnnonce(previous, formData, false, "corrected");
    case "save":
      return saveAnnonce(previous, formData, false);
    case "save-anyway":
      return saveAnnonce(previous, formData, true);
    case "restart":
      return { step: "paste", values: emptyAnnonce };
    default:
      return readAnnonce(previous, formData);
  }
}

/** The Annonce as Alexandra checked it, or why it cannot be saved. */
function checkedAnnonce(previous: AnnonceFormState, formData: FormData) {
  const values = {
    text: text(formData, "text"),
    url: text(formData, "url").trim(),
    plateforme: text(formData, "plateforme").trim(),
    extraction: previous.values.extraction,
    title: text(formData, "title"),
    company: text(formData, "company"),
    postedAt: text(formData, "postedAt"),
    deadline: text(formData, "deadline"),
    keywords: text(formData, "keywords"),
  };
  const annonce = annonceSchema.safeParse({
    text: values.text,
    ...(values.url ? { url: values.url } : {}),
    ...(values.plateforme ? { plateforme: values.plateforme } : {}),
    extraction: values.extraction,
    title: values.title,
    ...(values.company.trim() ? { company: values.company } : {}),
    keywords: splitKeywords(values.keywords),
    ...(values.postedAt ? { postedAt: values.postedAt } : {}),
    ...(values.deadline ? { deadline: values.deadline } : {}),
  });
  return annonce.success
    ? { ok: true as const, values, annonce: annonce.data }
    : {
        ok: false as const,
        refused: {
          step: "review",
          values,
          errors: errorsOf(annonce.error.issues),
        } satisfies AnnonceFormState,
      };
}

/**
 * Starts a CV for the Annonce whose fields Alexandra checked, saved with it (ADR 0009).
 * A link already saved is never saved twice: Alexandra is told, then chooses to write
 * the CV for that Annonce as it is (`known: "as-is"`) or with her corrections
 * (`known: "corrected"`; its text stays as archived). The same job at the same company
 * on the same Plateforme is told first, then generated if she confirms (`anyway`).
 */
async function generateFromAnnonce(
  previous: AnnonceFormState,
  formData: FormData,
  anyway: boolean,
  known?: "as-is" | "corrected",
): Promise<AnnonceFormState> {
  const checked = checkedAnnonce(previous, formData);
  if (!checked.ok) return checked.refused;
  const { annonce, values } = checked;
  const store = annonceStore();
  const existing = annonce.url ? store.withLink(annonce.url) : undefined;
  if (existing) {
    if (!known) return { step: "review", values, known: similarOf(existing) };
    if (known === "corrected") {
      const { title, company, url, plateforme, postedAt, deadline } = annonce;
      store.update(existing.id, {
        title,
        ...(company ? { company } : {}),
        ...(url ? { url } : {}),
        ...(plateforme ? { plateforme } : {}),
        ...(postedAt ? { postedAt } : {}),
        ...(deadline ? { deadline } : {}),
      });
    }
    const saved = store.get(existing.id) ?? existing;
    const unavailable = launch(
      { kind: "annonce", annonce: saved.annonce },
      saved.id,
    );
    return { step: "review", values, errors: { "": unavailable } };
  }
  const twin = store.similar(annonce).samePlateforme[0];
  if (twin && !anyway)
    return { step: "review", values, similar: similarOf(twin) };
  const unavailable = launch({ kind: "annonce", annonce });
  return { step: "review", values, errors: { "": unavailable } };
}

/** How the form names an Annonce that looks like the one checked. */
const similarOf = (row: AnnonceRow) => ({
  id: row.id,
  label: [row.annonce.title, row.annonce.company].filter(Boolean).join(" · "),
});

/**
 * Joins a CV just started to the Candidature of its Annonce, while it is « à envoyer »:
 * asked from the Candidature (`replace`), it takes the place of its CV; from anywhere
 * else, it only fills an empty place.
 */
function joinToCandidature(annonceId: number, cvId: number, replace: boolean) {
  const store = candidatureStore();
  const candidature = store.forAnnonce(annonceId);
  if (!candidature || candidature.status !== "a-envoyer") return;
  if (candidature.cv && !replace) return;
  store.changeCv(candidature.id, cvId);
}

/**
 * Starts a CV for an Annonce already saved (`annonce` in the form, its identifier),
 * from its page, from its Candidature (`from` is then `candidature`) or chosen in
 * « Nouveau CV ». An Annonce not kept or expired gets no more CV. The CV joins the
 * Candidature of the Annonce as soon as it starts.
 */
export async function generateFromSavedAnnonceAction(
  _previous: CvStepState,
  formData: FormData,
): Promise<CvStepState> {
  await requireSession();
  const id = Number(text(formData, "annonce"));
  const row = Number.isInteger(id) ? annonceStore().get(id) : undefined;
  if (!row) return { error: "Choisissez une Annonce enregistrée." };
  if (deadStatuses.includes(row.status)) {
    return {
      error: `Cette Annonce est ${annonceStatusLabels[row.status]}\u00a0: elle n'aura plus de CV.`,
    };
  }
  // Imported from a CSV (ticket 11): no text to write a CV for.
  if (!row.archived) {
    return {
      error:
        "Cette Annonce a \u00e9t\u00e9 import\u00e9e d'un CSV, sans son texte\u00a0: collez-le dans une nouvelle Annonce pour g\u00e9n\u00e9rer un CV.",
    };
  }
  const fromCandidature = text(formData, "from") === "candidature";
  if (
    fromCandidature &&
    candidatureStore().forAnnonce(row.id)?.status !== "a-envoyer"
  ) {
    return {
      error:
        "Cette Candidature est partie\u00a0: son CV ne change plus. Repassez-la à «\u00a0à envoyer\u00a0» pour lui écrire un CV.",
    };
  }
  return {
    error: launch({ kind: "annonce", annonce: row.annonce }, row.id, (cvId) =>
      joinToCandidature(row.id, cvId, fromCandidature),
    ),
  };
}

/**
 * Saves the Annonce checked, to be dealt with, without generating anything (ADR 0009).
 * A link already saved opens its Annonce instead; the same job at the same company on
 * the same Plateforme is told first, then saved if Alexandra confirms (`anyway`).
 */
async function saveAnnonce(
  previous: AnnonceFormState,
  formData: FormData,
  anyway: boolean,
): Promise<AnnonceFormState> {
  const checked = checkedAnnonce(previous, formData);
  if (!checked.ok) return checked.refused;
  const { annonce, values } = checked;
  const store = annonceStore();
  const existing = annonce.url ? store.withLink(annonce.url) : undefined;
  if (existing) redirect(`${annoncesPath}/${existing.id}?${doneParams.known}`);
  const [twin] = store.similar(annonce).samePlateforme;
  if (twin && !anyway)
    return { step: "review", values, similar: similarOf(twin) };
  const id = store.insert(annonce);
  refresh();
  redirect(
    `${annoncesPath}/${id}?${doneParams.created}=${encodeURIComponent(annonce.title)}`,
  );
}

/** Cancels a generation still running. */
export async function cancelGenerationAction(cvId: number) {
  await requireSession();
  cancelGeneration(cvStore(), cvId);
  refresh();
}

/** Starts again a generation that failed or was cancelled, for the same source. */
export async function restartGenerationAction(cvId: number) {
  await requireSession();
  const store = cvStore();
  const cv = store.get(cvId);
  const choice = providerFromEnv();
  if (!cv?.source || "unavailable" in choice || cv.generation === "running") {
    return;
  }
  store.restart(cvId);
  inBackground(cvId, cv.source, choice.provider);
  refresh();
}

/**
 * Deletes a CV, unless a Candidature uses it (step 3); a generation under way is
 * cancelled first. Back to the list, which tells it.
 */
export async function deleteCvAction(cvId: number): Promise<DeleteState> {
  await requireSession();
  const usages = cvUsagesOf(cvId);
  if (usages.length > 0) return { usages };
  const store = cvStore();
  const cv = store.get(cvId);
  const name = cv?.name ?? "";
  cancelGeneration(store, cvId);
  try {
    store.remove(cvId);
    // A frozen CV's files go with it (ticket 08).
    if (cv?.files) removeCvFiles(cvsDir(), cv.files);
  } catch (error) {
    console.error(error);
    return {
      error: `La suppression de «\u00a0${name}\u00a0» a échoué\u00a0: rien n'a changé.`,
    };
  }
  refresh();
  redirect(`/admin/cv?${doneParams.deleted}=${encodeURIComponent(name)}`);
}

/**
 * Saves the review of a draft CV (ticket 06): its name, the job title aimed at, the
 * wording and the order. A bullet keeps the Faits it cites, which must still be in the
 * Corpus; the facts that do not change come from the saved CV.
 */
export async function saveCvAction(
  cvId: number,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const values = formToObject(formData);
  const store = cvStore();
  const cv = store.get(cvId);
  if (!cv?.content || cv.status !== "draft" || cv.generation !== "done") {
    return {
      submission,
      values,
      errors: {
        "": "Ce CV ne se modifie pas : il est figé, ou pas encore rédigé.",
      },
    };
  }
  const edit = cvEditSchema.safeParse(values);
  if (!edit.success) {
    return { submission, values, errors: fieldErrors(edit.error, []) };
  }
  const corpus = corpusStore().readComplete();
  const unknown = unknownFacts(edit.data, factIndex(corpus));
  if (Object.keys(unknown).length > 0) {
    return { submission, values, errors: unknown };
  }
  store.saveEdit(
    cvId,
    edit.data.name,
    applyEdit(cv.content, edit.data, cvCatalog(corpus)),
  );
  // The list and the header show the new name.
  refresh();
  return { submission, values: edit.data, saved: true };
}

/** What « Figer » or « Dupliquer » says when it fails; a success opens the CV. */
export type CvStepState = { error?: string };

/**
 * Freezes a draft CV (ticket 08): its files are saved as they are, its content no
 * longer changes. Back on the CV, which tells it.
 */
export async function freezeCvAction(cvId: number): Promise<CvStepState> {
  await requireSession();
  const store = cvStore();
  let frozen: boolean;
  try {
    frozen = await freezeCv(
      store,
      cvId,
      corpusStore().readComplete(),
      cvsDir(),
    );
  } catch (error) {
    console.error(error);
    return {
      error:
        "Les fichiers du CV n'ont pas pu être enregistrés\u00a0: il n'est pas figé.",
    };
  }
  if (!frozen) {
    return {
      error: "Ce CV ne se fige pas\u00a0: il l'est déjà, ou n'est pas rédigé.",
    };
  }
  refresh();
  redirect(`/admin/cv/${cvId}?${doneParams.frozen}`);
}

/**
 * A new draft from a frozen CV (ticket 08), without its Annonce or its Cible, opened
 * at once; the copy's page tells it.
 */
export async function duplicateCvAction(cvId: number): Promise<CvStepState> {
  await requireSession();
  const store = cvStore();
  const copyId = store.duplicate(cvId);
  if (copyId === undefined) {
    return { error: "Seul un CV figé se duplique." };
  }
  const name = store.get(copyId)?.name ?? "";
  refresh();
  redirect(
    `/admin/cv/${copyId}?${doneParams.created}=${encodeURIComponent(name)}`,
  );
}

const nameSchema = z.object({
  name: z.string().trim().min(1, "Le nom du CV est obligatoire."),
});

/** Renames a frozen CV: its name is a private label, never in its files. */
export async function renameCvAction(
  cvId: number,
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSession();
  const submission = previous.submission + 1;
  const values = formToObject(formData);
  const parsed = nameSchema.safeParse(values);
  if (!parsed.success) {
    return { submission, values, errors: fieldErrors(parsed.error, []) };
  }
  if (!cvStore().rename(cvId, parsed.data.name)) {
    return {
      submission,
      values,
      errors: {
        "": "Ce CV n'est pas figé\u00a0: son nom se change dans sa relecture.",
      },
    };
  }
  refresh();
  return { submission, values: parsed.data, saved: true };
}
