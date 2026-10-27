import { redirect } from "next/navigation";
import { hasValidSession } from "@/admin/session";
import { LoginForm } from "@/components/admin/login-form";

export default async function Connexion() {
  if (await hasValidSession()) redirect("/admin");

  return (
    <main className="mx-auto w-full max-w-sm space-y-6 pt-16">
      <h1 className="text-3xl font-bold">Backoffice</h1>
      <LoginForm />
    </main>
  );
}
