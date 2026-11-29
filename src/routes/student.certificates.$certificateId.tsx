import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, Share2, ShieldCheck, XCircle } from "lucide-react";
import { Protected } from "@/components/app-shell";
import { StatusBadge } from "@/components/brand";
import { shareCert } from "@/components/cert-card";
import { VerifyTimeline } from "@/components/verify-timeline";
import { useApp } from "@/lib/app-store";
import { FingerprintBox } from "@/components/fingerprint";
import { toast } from "sonner";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/student/certificates/$certificateId")({
  head: ({ params }) =>
    seo(`Certificate ${params.certificateId}`, "Your certificate details and verification status."),
  component: () => (
    <Protected role="STUDENT">
      <Detail />
    </Protected>
  ),
});

function Detail() {
  const { certificateId } = Route.useParams();
  const { findCertificate, user, openFile } = useApp();
  const c = findCertificate(certificateId);
  if (!c || c.studentId !== user?.studentId) {
    return (
      <div className="card p-10 text-center">
        <p className="font-semibold">We couldn't find a certificate with that ID.</p>
        <Link to="/student/dashboard" className="btn btn-outline mt-4">
          Back to dashboard
        </Link>
      </div>
    );
  }
  const ok = c.status === "ACTIVE";
  return (
    <>
      <Link to="/student/dashboard" className="btn btn-ghost btn-sm mb-4 -ml-2">
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <div
        className={`mb-6 flex items-center gap-3 rounded-2xl p-5 ${ok ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive"}`}
      >
        {ok ? <ShieldCheck className="h-8 w-8" /> : <XCircle className="h-8 w-8" />}
        <p className="font-display text-xl font-bold sm:text-2xl">
          {ok
            ? "✓ Valid Certificate"
            : c.status === "REVOKED"
              ? "Certificate Revoked"
              : "Certificate Expired"}
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["Certificate ID", <span className="mono text-sm">{c.id}</span>],
              ["Student Name", c.studentName],
              ["Course", c.course],
              ["Institution", c.institution],
              ["Issue Date", c.issueDate],
              ["Certificate Status", <StatusBadge status={c.status} />],
              ["Verification Status", ok ? "Valid record" : "Not valid"],
            ].map(([k, v], i) => (
              <div key={i}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="mt-1 font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6">
            <FingerprintBox hash={c.sha256} chain={c.chain} />
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              className="btn btn-primary"
              disabled={!c.sha256}
              onClick={async () => {
                const e = await openFile(c.dbId, true);
                if (e) toast.error(e);
              }}
            >
              <Download className="h-4 w-4" /> Download Certificate
            </button>
            <button className="btn btn-outline" onClick={() => shareCert(c.id)}>
              <Share2 className="h-4 w-4" /> Share Verification
            </button>
          </div>
        </div>
        <div className="card p-6">
          <h2 className="mb-5 font-bold">Verification timeline</h2>
          <VerifyTimeline revoked={!ok} />
        </div>
      </div>
    </>
  );
}
