"use client";

import { useState } from "react";
import { type FieldErrors, valueAt } from "@/admin/form";
import type { CategoryChoice, UsedByChoice } from "@/admin/skill-choices";
import { type EntryAction, EntryForm } from "./entry-form";
import {
  IdField,
  LocalizedField,
  SelectField,
  TextField,
  VisibilityField,
} from "./fields";
import { TextList, useSuggestedId } from "./rows";
import { UsedByPicker } from "./used-by-picker";

export function SkillForm({
  action,
  initial,
  creating,
  categories,
  usedBy,
}: {
  action: EntryAction;
  initial: unknown;
  creating: boolean;
  /** The Skill categories of the Corpus, in their order. */
  categories: CategoryChoice[];
  /** The Experiences and Projects it can be linked to. */
  usedBy: UsedByChoice[];
}) {
  return (
    <EntryForm
      action={action}
      initial={initial}
      label="Compétence"
      fields={(values, errors) => (
        <SkillFields
          values={values}
          errors={errors}
          creating={creating}
          categories={categories}
          usedBy={usedBy}
        />
      )}
    />
  );
}

function SkillFields({
  values,
  errors,
  creating,
  categories,
  usedBy,
}: {
  values: unknown;
  errors?: FieldErrors;
  creating: boolean;
  categories: CategoryChoice[];
  usedBy: UsedByChoice[];
}) {
  const { id, edit, suggest } = useSuggestedId(valueAt(values, "id"));
  const text = (path: string) => valueAt(values, path);
  const [category, setCategory] = useState(
    text("category") || (categories[0]?.id ?? ""),
  );
  // The level is for languages only (ADR 0007); hidden, it is still sent and kept.
  const hasLevel =
    categories.find((choice) => choice.id === category)?.nature === "languages";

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
        // A new Skill goes into the first category by default.
        defaultValue={category}
        onChange={setCategory}
        errors={errors}
        options={categories.map((category) => ({
          value: category.id,
          label: category.label,
        }))}
      />
      <div hidden={!hasLevel}>
        <TextField
          name="level"
          label="Niveau (facultatif)"
          hint="Le niveau CECRL, par exemple C1."
          defaultValue={text("level")}
          errors={errors}
        />
      </div>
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
      <UsedByPicker choices={usedBy} values={values} errors={errors} />
    </>
  );
}
