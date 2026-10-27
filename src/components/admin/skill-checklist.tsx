import type { FieldErrors } from "@/admin/form";
import type { SkillChoice } from "@/admin/skill-choices";

/** Les Compétences citées par une Expérience ou un Projet, à cocher parmi celles du Corpus. */
export function SkillChecklist({
  skills,
  selected,
  errors,
}: {
  skills: SkillChoice[];
  selected: string[];
  errors?: FieldErrors;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">Compétences mises en œuvre</legend>
      {errors?.skills ? (
        <p className="text-sm text-error">{errors.skills}</p>
      ) : null}
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3">
        {skills.map((skill, index) => {
          const position = selected.indexOf(skill.id);
          // L'ordre des Compétences déjà choisies est gardé ; les nouvelles suivent.
          const slot = position >= 0 ? position : selected.length + index;
          return (
            <label key={skill.id} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                name={`skills.${slot}`}
                value={skill.id}
                defaultChecked={position >= 0}
                className="size-4"
              />
              {skill.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
