import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Info, Sparkles } from "lucide-react";
import { AuthLayout, Field, FormError } from "@/components/auth-layout";
import { PrototypeNote, Spinner } from "@/components/brand";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/student/login")({
  head: () => seo("Student Portal", "Access your verified educational credentials on CertiChain AI."),
  component: StudentLogin,
});

function StudentLogin() {
  const { login, loginDemo } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true); setError(null);
    const ok = await login("STUDENT", String(f.get("identifier")), String(f.get("password")));
    setLoading(false);
    if (ok) navigate({ to: "/student/dashboard" });
    else setError("Email or password is incorrect.");
  };

  return (
    <AuthLayout tagline="Your achievements, provably yours.">
      <h1 className="text-3xl font-bold">Student Portal</h1>
      <p className="mt-2 text-muted-foreground">Access your verified educational credentials.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Student Email / Student ID" id="identifier" required autoComplete="username" placeholder="you@student.edu or STU-2024-001" />
        <Field label="Password" id="password" type="password" required autoComplete="current-password" />
        <FormError msg={error} />
        <button className="btn btn-primary w-full" disabled={loading}>{loading ? <><Spinner /> Signing in...</> : "Sign In"}</button>
      </form>
      <button type="button" onClick={() => { loginDemo("STUDENT"); navigate({ to: "/student/dashboard" }); }} className="btn btn-outline mt-3 w-full">
        <Sparkles className="h-4 w-4 text-success" /> Demo Student
      </button>
      <p className="mt-6 flex gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" /> Student accounts are created or activated by participating institutions.
      </p>
      <div className="mt-6"><PrototypeNote /></div>
    </AuthLayout>
  );
}
