import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, FileBadge } from "lucide-react";
import { PageHeader, Protected } from "@/components/app-shell";
import { CertCard } from "@/components/cert-card";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/student/dashboard")({
  head: () => seo("Student Dashboard", "View, verify and share your educational credentials."),
  component: () => (
    <Protected role="STUDENT">
      <StudentDash />
    </Protected>
  ),
});

function StudentDash() {
  const { user, certificates } = useApp();
  const mine = certificates.filter((c) => c.studentId === user?.studentId);
  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.name.split(" ")[0] ?? "Student"}`}
        subtitle="Your credentials, ready to share and verify."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-1">
          <p className="text-xs font-bold tracking-[0.2em] text-muted-foreground">PROFILE</p>
          <dl className="mt-3 space-y-2 text-sm">
            {[
              ["Student Name", user?.name],
              ["Student ID", user?.studentId],
              ["Institution", user?.institution],
              ["Course", user?.course],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="card p-5">
          <BadgeCheck className="h-5 w-5 text-success" />
          <p className="mt-4 font-display text-3xl font-bold">{mine.length}</p>
          <p className="text-sm text-muted-foreground">Total Credentials</p>
        </div>
        <div className="card p-5">
          <FileBadge className="h-5 w-5 text-primary" />
          <p className="mt-4 font-display text-3xl font-bold">
            {mine.filter((c) => c.status === "ACTIVE").length}
          </p>
          <p className="text-sm text-muted-foreground">Active Certificates</p>
        </div>
      </div>
      <h2 className="mb-4 mt-10 text-lg font-bold">My certificates</h2>
      {mine.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mine.map((c) => (
            <CertCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <p className="card p-8 text-center text-muted-foreground">
          No certificates yet. Your institution will issue them here.
        </p>
      )}
    </>
  );
}
