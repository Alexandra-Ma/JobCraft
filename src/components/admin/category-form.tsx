"use client";

import { type FieldErrors, valueAt } from "@/admin/form";
import { natureLabels } from "@/admin/labels";
import { skillCategoryNatures } from "@/corpus/schema";
import { type EntryAction, EntryForm } from "./entry-form";
import { IdField, LocalizedField, SelectField, TextField } from "./fields";
import { TextList, useSuggestedId } from "./rows";

/** Le formulaire d'une Catégorie de Compétences. */
export function CategoryForm({
  action,
  initial,
  creating,
}: {
  action: EntryAction;
  initial: unknown;
  creating: boolean;
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Catégorie de Compétences"
      fields={(values, errors) => (
        <CategoryFields values={values} errors={errors} creating={creating} />
      )}
    />
  );
}

function CategoryFields({
  values,
  errors,
  creating,
}: {
  values: unknown;
  errors?: FieldErrors;
  creating: boolean;
}) {
  const { id, edit, suggest } = useSuggestedId(valueAt(values, "id"));
  const text = (path: string) => valueAt(values, path);

  return (
    <>
      <LocalizedField
        name="label"
        label="Libellé"
        values={{ fr: text("label.fr"), en: text("label.en") }}
        errors={errors}
        onFrenchInput={creating ? suggest : undefined}
      />
      <IdField creating={creating} value={id} onChange={edit} errors={errors} />
      <TextField
        name="symbol"
        label="Symbole (facultatif)"
        hint="Quatre caractères au plus, affichés sur le site devant la Catégorie (</>, { }…). Sans symbole : « • »."
        defaultValue={text("symbol")}
        errors={errors}
      />
      <SelectField
        name="nature"
        label="Nature"
        defaultValue={text("nature") || "skills"}
        errors={errors}
        options={skillCategoryNatures.map((nature) => ({
          value: nature,
          label: natureLabels[nature],
        }))}
      />
      <p className="text-sm text-muted">
        Savoir-faire : chaque Compétence doit être citée par une Expérience ou
        un Projet, sinon elle est orpheline. Métier : jamais orpheline. Langues
        : jamais orpheline, avec un niveau CECRL.
      </p>
      <TextList
        name="aliases"
        legend="Synonymes"
        hint="Les autres noms de cette Catégorie, que l'Assistant reconnaît (« front » pour Frontend). Ils sont publics."
        rowName="le synonyme"
        rowLabel="Synonyme"
        addLabel="Ajouter un synonyme"
        initial={
          values &&
          typeof values === "object" &&
          "aliases" in values &&
          Array.isArray(values.aliases)
            ? values.aliases
            : []
        }
        errors={errors}
      />
    </>
  );
}
