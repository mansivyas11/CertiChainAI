import type { ReactNode } from "react";
import { FloatingWords, Logo } from "./brand";

export function AuthLayout({ tagline, children }: { tagline: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink p-12 lg:flex lg:flex-col lg:justify-between">
        <FloatingWords tone="dark" />
        <div className="relative z-10"><Logo tone="dark" /></div>
        <div className="relative z-10">
          <h2 className="max-w-md text-5xl font-bold leading-tight text-ink-foreground">{tagline}</h2>
          <p className="mt-4 max-w-sm text-ink-foreground/60">Issue, hold and verify educational credentials with cryptographic confidence.</p>
        </div>
        <p className="relative z-10 text-xs text-ink-foreground/40">Stage 1 prototype · Demo data only</p>
      </div>
      <div className="relative flex flex-col overflow-hidden px-4 py-8 sm:px-10">
        <div className="lg:hidden"><FloatingWords /></div>
        <div className="relative z-10 lg:hidden"><Logo /></div>
        <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, id, ...props }: { label: string; id: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} name={id} className="field" {...props} />
    </div>
  );
}

export function FormError({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2.5 text-sm font-medium text-destructive">{msg}</p>;
}
