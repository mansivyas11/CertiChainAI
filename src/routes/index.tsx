import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  Fingerprint,
  GraduationCap,
  Link2,
  QrCode,
  ScanSearch,
  Sparkles,
  ShieldCheck,
  FileBadge,
  Zap,
  BadgeCheck,
} from "lucide-react";
import { FloatingWords } from "@/components/brand";
import { PublicHeader } from "@/components/public-header";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    seo(
      "Trust Every Credential",
      "AI-assisted certificate verification with blockchain-backed proof for a more trustworthy educational ecosystem.",
    ),
  component: Landing,
});

const steps = [
  { icon: Building2, t: "Institution issues certificate" },
  { icon: Fingerprint, t: "Certificate gets a digital fingerprint" },
  { icon: Link2, t: "Blockchain stores the proof" },
  { icon: GraduationCap, t: "Student receives the credential" },
  { icon: ScanSearch, t: "Anyone can verify it" },
];
const flow = [
  { icon: FileBadge, t: "Institution Issues Certificate" },
  { icon: Fingerprint, t: "Digital Fingerprint" },
  { icon: Link2, t: "Blockchain Proof" },
  { icon: QrCode, t: "QR Verification" },
  { icon: BadgeCheck, t: "Trusted Credential" },
];
const features = [
  {
    icon: ShieldCheck,
    t: "Secure Credentials",
    d: "Protect certificate authenticity with cryptographic proofs.",
    live: true,
  },
  {
    icon: Zap,
    t: "Fast Verification",
    d: "Make certificate checks simple and accessible.",
    live: true,
  },
  {
    icon: Sparkles,
    t: "AI-Assisted Processing",
    d: "Extract certificate details and review possible inconsistencies before issuance.",
    live: true,
  },
  {
    icon: Link2,
    t: "Blockchain Transparency",
    d: "Prepare for tamper-resistant proof using Algorand.",
    live: false,
  },
];

function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <FloatingWords />
      <PublicHeader />
      <section className="relative z-10 mx-auto max-w-4xl px-4 pb-20 pt-14 text-center sm:pt-24">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 mx-auto h-96 max-w-3xl rounded-full bg-[radial-gradient(closest-side,var(--secondary),transparent)]"
        />
        <span className="eyebrow animate-fade-in">
          <ShieldCheck className="h-3.5 w-3.5" /> Built for trusted digital credentials
        </span>
        <h1 className="mt-6 text-5xl font-extrabold leading-[1.02] sm:text-7xl">
          Trust Every
          <br />
          <span className="text-success">Credential.</span>
        </h1>
        <p className="mt-5 font-display text-lg font-semibold text-primary">
          Verify Every Achievement.
        </p>
        <p className="mx-auto mt-3 max-w-xl text-lg text-muted-foreground">
          AI-assisted certificate verification with blockchain-backed proof for a more trustworthy
          educational ecosystem.
        </p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/verify" className="btn btn-primary">
            Verify a Certificate <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/institution/login" className="btn btn-outline">
            <Building2 className="h-4 w-4" /> Institution Portal
          </Link>
          <Link to="/student/login" className="btn btn-outline">
            <GraduationCap className="h-4 w-4" /> Student Portal
          </Link>
        </div>

        <div className="card mx-auto mt-16 flex flex-wrap items-center justify-center gap-2 p-4 sm:gap-1 sm:p-5">
          {flow.map(({ icon: Icon, t }, i) => (
            <div key={t} className="flex items-center gap-1">
              <div
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold sm:text-sm ${i === flow.length - 1 ? "bg-success-soft text-success" : "bg-muted"}`}
              >
                <Icon className="h-4 w-4" /> {t}
              </div>
              {i < flow.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 text-muted-foreground sm:block" />
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 border-y bg-card/70 py-20 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <p className="text-xs font-bold tracking-[0.25em] text-success">HOW IT WORKS</p>
          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
            From classroom to verified, in five steps.
          </h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map(({ icon: Icon, t }, i) => (
              <li key={t} className="card p-5">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="mono text-xs text-muted-foreground">0{i + 1}</span>
                </div>
                <p className="mt-4 font-semibold leading-snug">{t}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-4 py-20 sm:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, t, d, live }) => (
            <div
              key={t}
              className="card p-6 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"
            >
              <div className="flex items-center justify-between">
                <Icon className="h-6 w-6 text-success" />
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider ${live ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}
                >
                  {live ? "AVAILABLE" : "COMING SOON"}
                </span>
              </div>
              <h3 className="mt-4 text-lg font-bold">{t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t py-8 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} CertiChain AI · AI-assisted review for institution staff ·
        Blockchain proof depends on issuer wallet setup
      </footer>
    </div>
  );
}
