"use client";

import { useActionState } from "react";
import { type LoginState, login } from "@/admin/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(
    login,
    {},
  );

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="password" className="block font-medium">
          Mot de passe
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "password-error" : undefined}
          className="block min-h-11 w-full rounded-lg bg-surface px-3 text-ink shadow-[0_0_0_1px_var(--line)]"
        />
        {state.error ? (
          <p id="password-error" role="alert" className="text-error">
            {state.error}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
