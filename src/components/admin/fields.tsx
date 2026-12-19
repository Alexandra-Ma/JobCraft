import type { ReactNode } from "react";
import type { FieldErrors } from "@/admin/form";

export const inputClass =
  "block min-h-11 w-full rounded-lg bg-surface px-3 py-2 text-ink shadow-[0_0_0_1px_var(--line)] aria-[invalid=true]:shadow-[0_0_0_2px_var(--error)]";

/** Le badge des champs qui ne sont jamais publiés. */
export function PrivateBadge() {
  return (
    <span className="ml-2 rounded-full bg-neutral px-2 py-0.5 text-xs font-medium text-muted">
      jamais publié
    </span>
  );
}

type TextFieldProps = {
  name: string;
  label: ReactNode;
  defaultValue: string;
  errors?: FieldErrors;
  type?: "text" | "email" | "url" | "tel" | "date";
  multiline?: boolean;
  /** Height of a multiline field, in lines. */
  rows?: number;
  required?: boolean;
  privateField?: boolean;
  hint?: string;
  /** An example of what to type, shown while the field is empty. */
  placeholder?: string;
  inputMode?: "numeric";
  onInput?: (value: string) => void;
  button?: ReactNode;
  buttonPos?: "right" | "left";
};

/** Un champ et son erreur, juste en dessous ; `name` est le chemin du champ dans l'entité. */
export function TextField({
  name,
  label,
  defaultValue,
  errors,
  type = "text",
  multiline = false,
  rows = 4,
  required = false,
  privateField = false,
  hint,
  placeholder,
  inputMode,
  onInput,
  button,
  buttonPos,
}: TextFieldProps) {
  const id = `field-${name}`;
  const error = errors?.[name];
  const describedBy =
    [hint ? `${id}-hint` : "", error ? `${id}-error` : ""]
      .filter(Boolean)
      .join(" ") || undefined;
  const common = {
    id,
    name,
    defaultValue,
    required,
    placeholder,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    className: inputClass,
    onInput: onInput
      ? (event: { currentTarget: { value: string } }) =>
          onInput(event.currentTarget.value)
      : undefined,
  };

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium">
        {label}
        {privateField ? <PrivateBadge /> : null}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <div className="relative">
        {button ? (
          <div className="absolute p-1 top-0 right-0">{button}</div>
        ) : null}
        {multiline ? (
          <textarea rows={rows} {...common} />
        ) : (
          <input type={type} inputMode={inputMode} {...common} />
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type LocalizedFieldProps = {
  name: string;
  label: string;
  values: { fr: string; en: string };
  errors?: FieldErrors;
  multiline?: boolean;
  /** Tout le texte est facultatif (le français aussi). */
  optional?: boolean;
  privateField?: boolean;
  onFrenchInput?: (value: string) => void;
};

/** Un texte localisé : le français, obligatoire, et l'anglais, facultatif, côte à côte. */
export function LocalizedField({
  name,
  label,
  values,
  errors,
  multiline,
  optional = false,
  privateField = false,
  onFrenchInput,
}: LocalizedFieldProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">
        {label}
        {optional ? " (facultatif)" : null}
        {privateField ? <PrivateBadge /> : null}
      </legend>
      <div className="grid gap-4 sm:group-data-[language-view=both]/language:grid-cols-2">
        {/* A field with an error stays shown, whatever the language view. */}
        <div
          className={
            errors?.[`${name}.fr`]
              ? ""
              : "group-data-[language-view=en]/language:hidden"
          }
        >
          <TextField
            name={`${name}.fr`}
            label="Français"
            defaultValue={values.fr}
            errors={errors}
            multiline={multiline}
            required={!optional}
            onInput={onFrenchInput}
          />
        </div>
        <div
          className={
            errors?.[`${name}.en`]
              ? ""
              : "group-data-[language-view=fr]/language:hidden"
          }
        >
          <TextField
            name={`${name}.en`}
            label="Anglais (facultatif)"
            defaultValue={values.en}
            errors={errors}
            multiline={multiline}
          />
        </div>
      </div>
    </fieldset>
  );
}

type SelectFieldProps = {
  name: string;
  label: string;
  options: readonly { value: string; label: string }[];
  defaultValue: string;
  errors?: FieldErrors;
  onChange?: (value: string) => void;
};

export function SelectField({
  name,
  label,
  options,
  defaultValue,
  errors,
  onChange,
}: SelectFieldProps) {
  const id = `field-${name}`;
  const error = errors?.[name];
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue}
        onChange={
          onChange ? (event) => onChange(event.currentTarget.value) : undefined
        }
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={inputClass}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Public ou privé : un élément privé n'est jamais affiché sur le site. */
export function VisibilityField({
  defaultValue,
  errors,
}: {
  defaultValue: string;
  errors?: FieldErrors;
}) {
  return (
    <SelectField
      name="visibility"
      label="Visibilité"
      defaultValue={defaultValue || "public"}
      errors={errors}
      options={[
        { value: "public", label: "Public : affiché sur le site" },
        {
          value: "prive",
          label: "Privé : jamais affiché, réservé aux CV générés",
        },
      ]}
    />
  );
}

/**
 * L'identifiant : proposé à la création à partir du titre et modifiable,
 * puis figé, parce qu'il sert dans les URL publiques.
 */
export function IdField({
  creating,
  value,
  onChange,
  errors,
}: {
  creating: boolean;
  value: string;
  onChange: (value: string) => void;
  errors?: FieldErrors;
}) {
  if (!creating) {
    return (
      <p>
        <span className="font-medium">Identifiant : </span>
        <code>{value}</code>
        <span className="text-sm text-muted">
          {" "}
          (figé : il sert dans les adresses publiques)
        </span>
      </p>
    );
  }
  const error = errors?.id;
  return (
    <div className="space-y-1">
      <label htmlFor="field-id" className="block font-medium">
        Identifiant
      </label>
      <p id="field-id-hint" className="text-sm text-muted">
        En kebab-case, proposé à partir du titre. Il ne pourra plus changer : il
        sert dans les adresses publiques.
      </p>
      <input
        id="field-id"
        name="id"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? "field-id-hint field-id-error" : "field-id-hint"
        }
        className={inputClass}
      />
      {error ? (
        <p id="field-id-error" className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
