import { Link } from "@tanstack/react-router";
import { ShieldCheck, CheckCircle2, XCircle, Clock } from "lucide-react";
import type { CertStatus } from "@/lib/mock-data";

const WORDS = [
  "VERIFY",
  "TRUST",
  "CERTICHAIN AI",
  "BLOCKCHAIN",
  "ALGORAND",
  "DIGITAL CREDENTIALS",
  "AUTHENTIC",
  "SECURE",
  "VERIFIED",
  "ARTIFICIAL INTELLIGENCE",
  "STUDENT SKILLS",
  "CERTIFICATE",
  "DIGITAL IDENTITY",
  "PROOF OF ACHIEVEMENT",
];
const POS = [
  [6, 8],
  [62, 6],
  [30, 18],
  [78, 26],
  [8, 36],
  [50, 44],
  [80, 52],
  [18, 60],
  [60, 68],
  [4, 78],
  [40, 86],
  [74, 90],
  [26, 96],
  [86, 14],
];
const SIZES = ["text-[10px] sm:text-xs", "text-xs sm:text-sm", "text-[11px] sm:text-base"];

export function FloatingWords({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-0 overflow-hidden select-none"
    >
      {WORDS.map((w, i) => (
        <span
          key={w}
          className={`animate-float-word absolute font-display font-bold tracking-[0.35em] whitespace-nowrap ${SIZES[i % 3]} ${tone === "dark" ? "text-ink-foreground/10" : "text-primary/[0.07]"}`}
          style={{
            left: `${POS[i]![0]}%`,
            top: `${POS[i]![1]}%`,
            ["--dur" as string]: `${18 + (i % 5) * 4}s`,
            animationDelay: `${-i * 2.3}s`,
          }}
        >
          {w}
        </span>
      ))}
    </div>
  );
}

export function Logo({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2">
      <span
        className={`grid h-8 w-8 place-items-center rounded-lg ${tone === "dark" ? "bg-success text-success-foreground" : "bg-primary text-primary-foreground"}`}
      >
        <ShieldCheck className="h-4.5 w-4.5" />
      </span>
      <span
        className={`font-display text-base font-bold tracking-tight ${tone === "dark" ? "text-ink-foreground" : "text-foreground"}`}
      >
        CertiChain <span className="text-success">AI</span>
      </span>
    </Link>
  );
}

export function StatusBadge({ status }: { status: CertStatus }) {
  const map = {
    ACTIVE: ["bg-success-soft text-success", CheckCircle2, "ACTIVE"],
    EXPIRED: ["bg-warning-soft text-warning", Clock, "EXPIRED"],
    REVOKED: ["bg-destructive-soft text-destructive", XCircle, "REVOKED"],
  } as const;
  const [cls, Icon, label] = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide ${cls}`}
    >
      <Icon className="h-3 w-3" /> {label.replace("✓ ", "")}
    </span>
  );
}

export function Spinner() {
  return (
    <span
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden
    />
  );
}

export function PrototypeNote() {
  return (
    <p className="text-center text-xs text-muted-foreground">
      Accounts are protected by secure sign-in. Passwords are never stored in our records.
    </p>
  );
}
