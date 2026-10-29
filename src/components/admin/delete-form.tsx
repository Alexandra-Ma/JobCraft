"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { DeleteState } from "@/admin/collection-actions";

/** Supprimer un élément, après confirmation ; s'il est encore cité, on dit par quoi. */
export function DeleteForm({
  action,
  name,
}: {
  action: () => Promise<DeleteState>;
  /** L'élément, dans la phrase de confirmation (« cette Expérience »). */
  name: string;
}) {
  const [state, formAction, pending] = useActionState<DeleteState>(action, {});
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(`Supprimer ${name} ? C'est définitif.`)) {
          event.preventDefault();
        }
      }}
      className="space-y-3 border-t border-line-soft pt-6"
    >
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-full bg-surface px-5 text-sm font-medium text-error shadow-[0_0_0_1px_var(--line)] hover:bg-neutral disabled:opacity-60"
      >
        Supprimer {name}
      </button>
      <output className="block">
        {state.error ? (
          <>
            <span className="text-error">{state.error}</span>
            <ul className="list-disc pl-6">
              {state.references?.map(({ label, href }) => (
                <li key={href}>
                  <Link href={href} className="text-accent">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </output>
    </form>
  );
}
