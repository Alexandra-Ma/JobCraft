"use client";

import { type FieldErrors, valueAt } from "@/admin/form";
import { categoryLabels } from "@/admin/labels";
import { skillCategories } from "@/corpus/schema";
import { type EntryAction, EntryForm } from "./entry-form";
import {
  IdField,
  LocalizedField,
  SelectField,
  TextField,
  VisibilityField,
} from "./fields";
import { TextList, useSuggestedId } from "./rows";

export function SkillForm({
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
      label="Compétence"
      fields={(values, errors) => (
        <SkillFields values={values} errors={errors} creating={creating} />
      )}
    />
  );
}

function SkillFields({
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
      <VisibilityField defaultValue={text("visibility")} errors={errors} />
      <SelectField
        name="category"
        label="Catégorie"
        defaultValue={text("category") || "frontend"}
        errors={errors}
        options={skillCategories.map((category) => ({
          value: category,
          label: categoryLabels[category],
        }))}
      />
      <TextField
        name="level"
        label="Niveau (facultatif)"
        hint="Pour les langues : le niveau CECRL, par exemple C1."
        defaultValue={text("level")}
        errors={errors}
      />
      <TextList
        name="aliases"
        legend="Synonymes"
        hint="Les autres noms de cette Compétence dans les annonces (React.js, ReactJS…)."
        rowName="le synonyme"
        rowLabel="Synonyme"
        addLabel="Ajouter un synonyme"
        initial={
          ((values as Record<string, unknown> | undefined)?.aliases as
            | unknown[]
            | undefined) ?? []
        }
        errors={errors}
        privateField
      />
    </>
  );
}
