import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { AuthLayout, Field, FormError } from "@/components/auth-layout";
import { Spinner } from "@/components/brand";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/institution/register")({
  head: () =>
    seo(
      "Register Institution",
      "Create a CertiChain AI institution account to start issuing verifiable certificates.",
    ),
  component: Register,
});

function Register() {
  const { registerInstitution } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Record<
      "name" | "institutionId" | "email" | "admin" | "password" | "confirm",
      string
    >;
    if (f.password.length < 8) return setError("Password must be at least 8 characters.");
    if (f.password !== f.confirm) return setError("Passwords don't match.");
    setError(null);
    setLoading(true);
    const err = await registerInstitution({
      name: f.name,
      institutionId: f.institutionId,
      email: f.email,
      admin: f.admin,
      password: f.password,
    });
    setLoading(false);
    if (err) setError(err);
    else setDone(f.email);
  };

  return (
    <AuthLayout tagline="Join the network of trusted issuers.">
      {done ? (
        <div className="card animate-scale-in p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
          <p className="mt-4 text-lg font-semibold">
            Your institution account has been created successfully.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            We sent a confirmation link to <b>{done}</b>. Confirm your email, then sign in.
          </p>
          <Link to="/institution/login" className="btn btn-primary mt-6 w-full">
            Go to Sign In
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-bold">Register your institution</h1>
          <p className="mt-2 text-muted-foreground">Set up an issuer account in under a minute.</p>
          <form onSubmit={submit} className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Institution Name" id="name" required />
            </div>
            <Field
              label="Institution ID"
              id="institutionId"
              required
              placeholder="e.g. AICTE-1234"
            />
            <Field label="Institution Email" id="email" type="email" required />
            <div className="sm:col-span-2">
              <Field label="Administrator Name" id="admin" required />
            </div>
            <Field
              label="Password"
              id="password"
              type="password"
              required
              autoComplete="new-password"
            />
            <Field
              label="Confirm Password"
              id="confirm"
              type="password"
              required
              autoComplete="new-password"
            />
            <div className="sm:col-span-2 space-y-4">
              <FormError msg={error} />
              <button className="btn btn-primary w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner /> Creating account...
                  </>
                ) : (
                  "Create Institution Account"
                )}
              </button>
            </div>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/institution/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
