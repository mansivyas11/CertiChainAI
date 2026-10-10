import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, FileBadge, FilePlus2, ScanSearch, UserPlus, Users, XCircle, ArrowUpRight } from "lucide-react";
import { PageHeader, Protected } from "@/components/app-shell";
import { ComingSoon } from "@/components/coming-soon";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/institution/dashboard")({
  head: () => seo("Institution Dashboard", "Manage students and issue trusted digital credentials."),
  component: () => <Protected role="INSTITUTION"><Dashboard /></Protected>,
});

const actIcon = { issued: FilePlus2, verified: BadgeCheck, added: UserPlus, revoked: XCircle };
const actTone = { issued: "bg-secondary text-primary", verified: "bg-success-soft text-success", added: "bg-accent text-accent-foreground", revoked: "bg-destructive-soft text-destructive" };

function Dashboard() {
  const { students, certificates, activity, user } = useApp();
  const stats = [
    { label: "Total Students", value: students.length, icon: Users },
    { label: "Certificates Issued", value: certificates.length, icon: FileBadge },
    { label: "Certificates Verified", value: certificates.filter((c) => c.status === "VERIFIED").length, icon: BadgeCheck },
    { label: "Revoked Certificates", value: certificates.filter((c) => c.status === "REVOKED").length, icon: XCircle },
  ];
  const actions = [
    { to: "/institution/certificates/new", label: "Issue Certificate", icon: FilePlus2 },
    { to: "/institution/students", label: "Manage Students", icon: Users },
    { to: "/institution/certificates", label: "View Certificates", icon: FileBadge },
    { to: "/verify", label: "Verify Certificate", icon: ScanSearch },
  ] as const;

  return (
    <>
      <PageHeader title={`Welcome back, ${user?.name ?? "Institution Admin"}`} subtitle="Manage students and issue trusted digital credentials." />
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
                <div className="flex items-start justify-between"><Icon className="h-5 w-5 text-success" /><ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-foreground" /></div>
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
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${actTone[a.kind]}`}><Icon className="h-4 w-4" /></span>
                  <p className="min-w-0 flex-1 text-sm">{a.text}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">{a.time}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className="mt-8"><ComingSoon /></div>
    </>
  );
}
