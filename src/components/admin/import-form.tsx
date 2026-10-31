"use client";

import { FileText, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ImportResult } from "@/admin/cv-import";
import { doneParams } from "@/admin/usages";
import { TextField } from "./fields";
import { fieldsInError, showToast } from "./toaster";

/** A file's name without its extension: the CV's name until Alexandra types one. */
const baseName = (file: string) => file.replace(/\.[^.]+$/, "");

/** « 245 Ko », « 1,2 Mo ». */
function sizeOf(bytes: number) {
  const format = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
  return bytes < 1024 * 1024
    ? `${format.format(Math.max(1, Math.round(bytes / 1024)))}\u00a0Ko`
    : `${format.format(bytes / (1024 * 1024))}\u00a0Mo`;
}

/**
 * Drops a CV made elsewhere (ticket 09): a PDF and its name. Sent to a route, not a
 * Server Action (1 Mo at most); the new CV opens once saved.
 */
export function ImportForm() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ name: string; size: number }>();
  const [dragging, setDragging] = useState(false);
  const fileError = errors.file;

  /** A file chosen or dropped: shown in its zone, its name for the CV's if none. */
  function choose(file: File | undefined) {
    setChosen(file ? { name: file.name, size: file.size } : undefined);
    const name = form.current?.elements.namedItem("name");
    if (file && name instanceof HTMLInputElement && !name.value) {
      name.value = baseName(file.name);
    }
  }

  async function send(data: FormData) {
    setPending(true);
    const result: ImportResult = await fetch("/admin/cv-fichiers", {
      method: "POST",
      body: data,
    })
      .then((response) => response.json())
      .catch(() => ({
        errors: { "": "L'envoi a échoué : réessayez." },
      }));
    setPending(false);
    if ("errors" in result) {
      setErrors(result.errors);
      showToast("error", result.errors[""] ?? fieldsInError);
      return;
    }
    // Next keeps this page, hidden, for the way back: « Ajouter » finds it empty.
    form.current?.reset();
    setChosen(undefined);
    setErrors({});
    router.push(
      `/admin/cv/${result.id}?${doneParams.created}=${encodeURIComponent(result.name)}`,
    );
    // The list and the count in the navigation show the new CV.
    router.refresh();
  }

  return (
    <form
      ref={form}
      noValidate
      aria-label="Fichier"
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void send(new FormData(event.currentTarget));
      }}
    >
      <div className="space-y-1">
        <p id="field-file-label" className="font-medium">
          Fichier PDF
        </p>
        <p id="field-file-hint" className="text-sm text-muted">
          Un CV fait en dehors de l'app, 5 Mo au maximum. Il est gardé tel quel.
        </p>
        {/* The input stays in the page, hidden: Tab reaches it, Entrée or Espace
            opens the folder, and its zone shows the focus. */}
        <input
          ref={input}
          id="field-file"
          name="file"
          type="file"
          accept="application/pdf,.pdf"
          required
          aria-labelledby="field-file-label"
          aria-invalid={fileError ? true : undefined}
          aria-describedby={
            fileError ? "field-file-hint field-file-error" : "field-file-hint"
          }
          className="peer sr-only"
          onChange={(event) => choose(event.currentTarget.files?.[0])}
        />
        <label
          htmlFor="field-file"
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (input.current && event.dataTransfer.files.length > 0) {
              input.current.files = event.dataTransfer.files;
              choose(event.dataTransfer.files[0]);
            }
          }}
          data-dragging={dragging || undefined}
          data-invalid={fileError ? true : undefined}
          className="flex min-h-36 cursor-pointer [&>*]:pointer-events-none flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line bg-surface px-4 py-6 text-center hover:border-accent hover:bg-accent-soft peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent data-dragging:border-accent data-dragging:bg-accent-soft data-invalid:border-error"
        >
          {chosen ? (
            <>
              <FileText aria-hidden="true" size={28} className="text-accent" />
              <span className="font-medium [overflow-wrap:anywhere]">
                {chosen.name}
              </span>
              <span className="text-sm text-muted">
                {sizeOf(chosen.size)} · cliquez pour en choisir un autre
              </span>
            </>
          ) : (
            <>
              <Upload aria-hidden="true" size={28} className="text-accent" />
              <span className="font-medium">Cliquez pour choisir un PDF</span>
              <span className="text-sm text-muted">ou déposez-le ici</span>
            </>
          )}
        </label>
        {fileError ? (
          <p id="field-file-error" className="text-sm text-error">
            {fileError}
          </p>
        ) : null}
      </div>
      <TextField
        name="name"
        label="Nom du CV"
        hint="Privé : pour le retrouver dans la liste et le joindre aux Candidatures."
        defaultValue=""
        errors={errors}
        required
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-full bg-brand px-6 font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? "Envoi…" : "Déposer le CV"}
      </button>
    </form>
  );
}
