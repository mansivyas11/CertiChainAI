import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, Protected } from "@/components/app-shell";
import { CertCard } from "@/components/cert-card";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/student/certificates/")({
  head: () => seo("My Certificates", "All credentials issued to you."),
  component: () => (
    <Protected role="STUDENT">
      <List />
    </Protected>
  ),
});

function List() {
  const { user, certificates } = useApp();
  const mine = certificates.filter((c) => c.studentId === user?.studentId);
  return (
    <>
      <PageHeader title="My Certificates" subtitle={`${mine.length} credentials`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mine.map((c) => (
          <CertCard key={c.id} c={c} />
        ))}
      </div>
    </>
  );
}
