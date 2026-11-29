import { useState, type ReactNode } from "react";
import { Eye, EyeOff, Fingerprint, Link2, ShieldCheck, Sparkles } from "lucide-react";
import { FloatingWords, Logo } from "./brand";

export function AuthLayout({ tagline, children }: { tagline: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink p-12 lg:flex lg:flex-col lg:justify-between">
        <FloatingWords tone="dark" />
        <div className="relative z-10">
          <Logo tone="dark" />
        </div>
        <div className="relative z-10">
          <h2 className="max-w-md text-5xl font-bold leading-tight text-ink-foreground">
            {tagline}
          </h2>
          <p className="mt-3 font-display text-lg font-semibold text-success">
            Trust Every Credential. Verify Every Achievement.
          </p>
          <p className="mt-4 max-w-sm text-ink-foreground/60">
            An intelligent educational credential platform combining AI-assisted verification with
            blockchain-backed certificate authenticity.
          </p>
          <div className="mt-8 flex gap-3 text-ink-foreground/50">
            {[ShieldCheck, Fingerprint, Link2, Sparkles].map((I, i) => (
              <span
                key={i}
                className="grid h-11 w-11 place-items-center rounded-xl border border-ink-foreground/15"
              >
                <I className="h-5 w-5" />
              </span>
            ))}
          </div>
        </div>
        <p className="relative z-10 text-xs text-ink-foreground/40">
          Stage 1 prototype · Demo data only
        </p>
      </div>
      <div className="relative flex flex-col overflow-hidden px-4 py-8 sm:px-10">
        <div className="lg:hidden">
          <FloatingWords />
        </div>
        <div className="relative z-10 lg:hidden">
          <Logo />
        </div>
        <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Field({
  label,
  id,
  type,
  ...props
}: { label: string; id: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          className={`field ${isPw ? "pr-11" : ""}`}
          type={isPw && show ? "text" : type}
          {...props}
        />
        {isPw && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

export function FormError({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <p
      role="alert"
      className="rounded-lg bg-destructive-soft px-3 py-2.5 text-sm font-medium text-destructive"
    >
      {msg}
    </p>
  );
}
