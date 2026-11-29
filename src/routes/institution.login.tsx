import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AuthLayout, Field, FormError } from "@/components/auth-layout";
import { PrototypeNote, Spinner } from "@/components/brand";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/institution/login")({
  head: () =>
    seo(
      "Institution Sign In",
      "Sign in to the CertiChain AI institution portal to issue and manage certificates.",
    ),
  component: InstitutionLogin,
});

function InstitutionLogin() {
  const { login, requestPasswordReset } = useApp();
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setLoading(true);
    setError(null);
    const err = await login("INSTITUTION", String(f.get("email")), String(f.get("password")));
    setLoading(false);
    if (!err) navigate({ to: "/institution/dashboard" });
    else setError(err);
  };

  return (
    <AuthLayout tagline="Build trust into every certificate.">
      <h1 className="text-3xl font-bold">Institution Portal</h1>
      <p className="mt-2 text-muted-foreground">Sign in to issue and manage credentials.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field
          label="Institution Email"
          id="email"
          type="email"
          required
          autoComplete="email"
          placeholder="admin@university.edu"
        />
        <Field
          label="Password"
          id="password"
          type="password"
          required
          autoComplete="current-password"
        />
        <FormError msg={error} />
        <button className="btn btn-primary w-full" disabled={loading}>
          {loading ? (
            <>
              <Spinner /> Signing in...
            </>
          ) : (
            "Sign In"
          )}
        </button>
      </form>
      <button
        type="button"
        className="mt-3 w-full text-center text-sm font-semibold text-primary hover:underline"
        onClick={async () => {
          const email = (document.getElementById("email") as HTMLInputElement | null)?.value ?? "";
          if (!email.includes("@")) {
            setResetMsg("Enter your email above, then click Forgot password.");
            return;
          }
          const e = await requestPasswordReset(email);
          setResetMsg(
            e ?? "If an account exists, a password reset link has been sent to your email.",
          );
        }}
      >
        Forgot password?
      </button>
      {resetMsg && (
        <p role="status" className="mt-2 text-center text-sm text-muted-foreground">
          {resetMsg}
        </p>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New institution?{" "}
        <Link
          to="/institution/register"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
      <div className="mt-6">
        <PrototypeNote />
      </div>
    </AuthLayout>
  );
}
