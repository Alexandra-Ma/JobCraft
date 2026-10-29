"use client";

import { useId, useState } from "react";
import type { FieldErrors } from "@/admin/form";
import { LocalizedField } from "./fields";

type ImageFieldProps = {
  /** Chemin de l'image dans l'entité (`photo`, `employer.icon`). */
  name: string;
  label: string;
  values: { src: string; alt: { fr: string; en: string } };
  errors?: FieldErrors;
  /** Une image facultative peut être retirée ; son texte alternatif n'est exigé que si elle est là. */
  optional?: boolean;
};

/**
 * Une image du Corpus : aperçu, téléversement immédiat (le chemin obtenu part avec le
 * formulaire) et texte alternatif.
 */
export function ImageField({
  name,
  label,
  values,
  errors,
  optional = false,
}: ImageFieldProps) {
  const [src, setSrc] = useState(values.src);
  const [status, setStatus] = useState<{ busy?: boolean; error?: string }>({});
  const inputId = useId();
  const error = status.error ?? errors?.[`${name}.src`] ?? errors?.[name];

  async function upload(file: File) {
    setStatus({ busy: true });
    const body = new FormData();
    body.set("file", file);
    const result: { src?: string; error?: string } = await fetch(
      "/admin/images",
      { method: "POST", body },
    )
      .then(
        (response) =>
          response.json() as Promise<{ src?: string; error?: string }>,
      )
      .catch(() => ({ error: "Téléversement impossible : réessayez." }));
    if (result.src) {
      setSrc(result.src);
      setStatus({});
    } else {
      setStatus({ error: result.error ?? "Téléversement impossible." });
    }
  }

  return (
    <fieldset className="space-y-3 rounded-xl bg-surface p-4 shadow-[0_0_0_1px_var(--line)]">
      <legend className="px-1 font-semibold">
        {label}
        {optional ? " (facultatif)" : null}
      </legend>
      <input type="hidden" name={`${name}.src`} value={src} />
      <div className="flex flex-wrap items-center gap-4">
        {src ? (
          // Aperçu seulement : le texte alternatif se saisit juste en dessous.
          // biome-ignore lint/performance/noImgElement: aperçu d'une image qui vient d'être téléversée
          <img
            src={src}
            alt=""
            className="h-24 w-auto rounded-lg bg-neutral object-contain"
          />
        ) : (
          <p className="m-0 text-muted">Aucune image.</p>
        )}
        <div className="min-w-0 max-w-full space-y-1">
          <label htmlFor={inputId} className="block font-medium">
            {src ? "Remplacer l'image" : "Téléverser une image"}
          </label>
          <input
            id={inputId}
            type="file"
            // Its own width would overflow a phone screen.
            className="max-w-full"
            accept="image/png,image/jpeg,image/webp,image/gif"
            aria-describedby={error ? `${inputId}-error` : `${inputId}-hint`}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void upload(file);
            }}
          />
          <p id={`${inputId}-hint`} className="m-0 text-sm text-muted">
            PNG, JPEG, WebP ou GIF, 5 Mo au maximum.
          </p>
        </div>
        {optional && src ? (
          <button
            type="button"
            onClick={() => setSrc("")}
            className="min-h-11 rounded-full bg-surface px-4 text-sm font-medium text-ink shadow-[0_0_0_1px_var(--line)] hover:bg-neutral"
          >
            Retirer l'image
          </button>
        ) : null}
      </div>
      <p aria-live="polite" className="m-0 text-sm">
        {status.busy ? "Téléversement…" : null}
        {error ? (
          <span id={`${inputId}-error`} className="text-error">
            {error}
          </span>
        ) : null}
      </p>
      <LocalizedField
        name={`${name}.alt`}
        label="Texte alternatif"
        values={values.alt}
        errors={errors}
        optional={optional}
      />
    </fieldset>
  );
}

/** Les valeurs d'un champ image, lues à `name` dans l'entité (`""` : l'entité est l'image). */
export function imageValues(read: (path: string) => string, name: string) {
  const at = (path: string) => read(name ? `${name}.${path}` : path);
  return {
    src: at("src"),
    alt: { fr: at("alt.fr"), en: at("alt.en") },
  };
}
