import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AuthLayout, Field, FormError } from "@/components/auth-layout";
import { Spinner } from "@/components/brand";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => seo("Set Your Password", "Set or reset your CertiChain AI account password."),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const { refresh } = useApp();
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("password")),
      confirm = String(f.get("confirm"));
    if (pw.length < 8) return setError("Password must be at least 8 characters.");
    if (pw !== confirm) return setError("Passwords don't match.");
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) {
      setLoading(false);
      return setError("We couldn't update your password. The link may have expired.");
    }
    await refresh();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: roles } = user
      ? await supabase.from("user_roles").select("role").eq("user_id", user.id)
      : { data: [] };
    setLoading(false);
    navigate({
      to: roles?.some((r) => r.role === "institution_admin")
        ? "/institution/dashboard"
        : "/student/dashboard",
    });
  };

  return (
    <AuthLayout tagline="Secure access to your credentials.">
      <h1 className="text-3xl font-bold">Set your password</h1>
      <p className="mt-2 text-muted-foreground">
        Choose a password for your CertiChain AI account.
      </p>
      {ready ? (
        <form onSubmit={submit} className="mt-8 space-y-4">
          <Field
            label="New Password"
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
          <FormError msg={error} />
          <button className="btn btn-primary w-full" disabled={loading}>
            {loading ? (
              <>
                <Spinner /> Saving...
              </>
            ) : (
              "Save Password"
            )}
          </button>
        </form>
      ) : (
        <div className="mt-8 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          Open this page from the link in your invitation or password-reset email.{" "}
          <Link to="/student/login" className="font-semibold text-primary hover:underline">
            Back to sign in
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
