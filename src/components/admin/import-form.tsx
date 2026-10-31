"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { ImportResult } from "@/admin/cv-import";
import { doneParams } from "@/admin/usages";
import { TextField } from "./fields";
import { fieldsInError, showToast } from "./toaster";

/** A file's name without its extension: the CV's name until Alexandra types one. */
const baseName = (file: string) => file.replace(/\.[^.]+$/, "");

/**
 * Drops a CV made elsewhere (ticket 09): a PDF and its name. Sent to a route, not a
 * Server Action (1 Mo at most); the new CV opens once saved.
 */
export function ImportForm() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const fileError = errors.file;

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
        <label htmlFor="field-file" className="block font-medium">
          Fichier PDF
        </label>
        <p id="field-file-hint" className="text-sm text-muted">
          Un CV fait en dehors de l'app, 5 Mo au maximum. Il est gardé tel quel.
        </p>
        <input
          id="field-file"
          name="file"
          type="file"
          accept="application/pdf,.pdf"
          required
          aria-invalid={fileError ? true : undefined}
          aria-describedby={
            fileError ? "field-file-hint field-file-error" : "field-file-hint"
          }
          // Its own width would overflow a phone screen.
          className="max-w-full"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            const name = form.current?.elements.namedItem("name");
            if (file && name instanceof HTMLInputElement && !name.value) {
              name.value = baseName(file.name);
            }
          }}
        />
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
