import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  FileBadge,
  FilePlus2,
  ScanSearch,
  UserPlus,
  Users,
  XCircle,
  ArrowUpRight,
  Settings2,
} from "lucide-react";
import { PageHeader, Protected } from "@/components/app-shell";
import { ComingSoon } from "@/components/coming-soon";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { applyVerifyMigration } from "@/lib/apply-migration.server";
import { Spinner } from "@/components/brand";

export const Route = createFileRoute("/institution/dashboard")({
  head: () =>
    seo("Institution Dashboard", "Manage students and issue trusted digital credentials."),
  component: () => (
    <Protected role="INSTITUTION">
      <Dashboard />
    </Protected>
  ),
});

const actIcon = { issued: FilePlus2, verified: BadgeCheck, added: UserPlus, revoked: XCircle };
const actTone = {
  issued: "bg-secondary text-primary",
  verified: "bg-success-soft text-success",
  added: "bg-accent text-accent-foreground",
  revoked: "bg-destructive-soft text-destructive",
};

function Dashboard() {
  const { students, certificates, activity, user } = useApp();
  const applyMigration = useServerFn(applyVerifyMigration);
  const [setupOpen, setSetupOpen] = useState(false);
  const [dbPassword, setDbPassword] = useState("");
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupMsg, setSetupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const stats = [
    { label: "Total Students", value: students.length, icon: Users },
    { label: "Certificates Issued", value: certificates.length, icon: FileBadge },
    {
      label: "Active Certificates",
      value: certificates.filter((c) => c.status === "ACTIVE").length,
      icon: BadgeCheck,
    },
    {
      label: "Revoked Certificates",
      value: certificates.filter((c) => c.status === "REVOKED").length,
      icon: XCircle,
    },
  ];
  const actions = [
    { to: "/institution/certificates/new", label: "Issue Certificate", icon: FilePlus2 },
    { to: "/institution/students", label: "Manage Students", icon: Users },
    { to: "/institution/certificates", label: "View Certificates", icon: FileBadge },
    { to: "/verify", label: "Verify Certificate", icon: ScanSearch },
  ] as const;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.name ?? "Institution Admin"}`}
        subtitle="Manage students and issue trusted digital credentials."
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card p-5">
            <Icon className="h-5 w-5 text-muted-foreground" />
            <p className="mt-4 font-display text-3xl font-bold">{value}</p>
            <p className="mt-1 text-sm text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-2">
          <h2 className="mb-4 text-lg font-bold">Quick actions</h2>
          <div className="grid grid-cols-2 gap-3">
            {actions.map(({ to, label, icon: Icon }) => (
              <Link key={label} to={to} className="card group p-4 transition hover:border-success">
                <div className="flex items-start justify-between">
                  <Icon className="h-5 w-5 text-success" />
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-foreground" />
                </div>
                <p className="mt-6 text-sm font-semibold">{label}</p>
              </Link>
            ))}
          </div>
        </section>
        <section className="lg:col-span-3">
          <h2 className="mb-4 text-lg font-bold">Recent activity</h2>
          <ul className="card divide-y">
            {activity.map((a, i) => {
              const Icon = actIcon[a.kind];
              return (
                <li key={i} className="flex items-center gap-3 p-4">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${actTone[a.kind]}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <p className="min-w-0 flex-1 text-sm">{a.text}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">{a.time}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className="mt-8">
        <ComingSoon />
      </div>

      {/* One-time setup: apply public verification DB policies */}
      <div className="mt-8 rounded-xl border border-warning/40 bg-warning-soft p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Settings2 className="h-5 w-5 shrink-0 text-warning" />
            <div>
              <p className="font-semibold">Enable Public Certificate Verification</p>
              <p className="mt-1 text-sm text-muted-foreground">
                One-time setup needed so anyone can verify certificates by ID. Requires your Supabase database password.
              </p>
            </div>
          </div>
          <button className="btn btn-outline btn-sm shrink-0" onClick={() => setSetupOpen(!setupOpen)}>
            {setupOpen ? "Hide" : "Set up"}
          </button>
        </div>
        {setupOpen && (
          <div className="mt-4 space-y-3 border-t pt-4">
            <p className="text-sm text-muted-foreground">
              Get your DB password from:{" "}
              <a
                href="https://supabase.com/dashboard/project/tbojmmvqwjbyspjvanmb/settings/database"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline"
              >
                Supabase → Project Settings → Database → Database password
              </a>
            </p>
            <input
              type="password"
              className="field"
              placeholder="Database password"
              value={dbPassword}
              onChange={(e) => setDbPassword(e.target.value)}
            />
            {setupMsg && (
              <p className={`rounded-md px-3 py-2 text-sm ${setupMsg.ok ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive"}`}>
                {setupMsg.text}
              </p>
            )}
            <button
              className="btn btn-primary btn-sm"
              disabled={setupLoading || !dbPassword.trim()}
              onClick={async () => {
                setSetupLoading(true);
                setSetupMsg(null);
                try {
                  const r = await applyMigration({ data: { dbPassword: dbPassword.trim() } });
                  if (r.ok) {
                    setSetupMsg({
                      ok: true,
                      text: r.message ?? "Public verification and certificate storage are configured.",
                    });
                  } else {
                    setSetupMsg({ ok: false, text: r.error ?? "Setup failed. Check the password and try again." });
                  }
                } catch (err) {
                  setSetupMsg({ ok: false, text: `Unexpected error: ${err instanceof Error ? err.message : String(err)}` });
                } finally {
                  setSetupLoading(false);
                }
              }}
            >
              {setupLoading ? <><Spinner /> Applying…</> : "Apply migration"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
