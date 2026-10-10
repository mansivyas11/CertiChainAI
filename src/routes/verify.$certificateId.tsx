import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, SearchX, ShieldCheck, XCircle } from "lucide-react";
import { FloatingWords, Spinner } from "@/components/brand";
import { PublicHeader } from "@/components/public-header";
import { VerifyTimeline } from "@/components/verify-timeline";
import { ComingSoon } from "@/components/coming-soon";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/verify/$certificateId")({
  head: ({ params }) => seo(`Verification ${params.certificateId}`, "Public verification result for an educational certificate."),
  component: Result,
});

function Result() {
  const { certificateId } = Route.useParams();
  const { findCertificate, hydrated } = useApp();
  const c = findCertificate(certificateId);
  const ok = c && c.status !== "REVOKED";

  return (
    <div className="relative min-h-screen overflow-hidden">
      <FloatingWords />
      <PublicHeader />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-20 pt-8">
        <Link to="/verify" className="btn btn-ghost btn-sm -ml-2 mb-4"><ArrowLeft className="h-4 w-4" /> Verify another</Link>
        {!c ? (
          !hydrated ? <div className="grid place-items-center py-20"><Spinner /></div> :
          <div className="card p-10 text-center">
            <SearchX className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-4 text-lg font-semibold">We couldn't find a certificate with that ID.</p>
            <p className="mono mt-1 text-sm text-muted-foreground">{certificateId}</p>
          </div>
        ) : (
          <div className="card overflow-hidden animate-fade-in">
            <div className={`flex items-center gap-4 p-6 ${ok ? "bg-success-soft text-success" : "bg-destructive-soft text-destructive"}`}>
              {ok ? <ShieldCheck className="h-10 w-10" /> : <XCircle className="h-10 w-10" />}
              <div>
                <p className="font-display text-2xl font-bold">{ok ? "✓ Certificate Verified" : "The certificate could not be verified."}</p>
                <p className="text-sm opacity-80">{ok ? "This credential matches the issuer's record." : "This certificate has been revoked by the issuing institution."}</p>
              </div>
            </div>
            <div className="grid gap-8 p-6 sm:grid-cols-5 sm:p-8">
              <dl className="space-y-4 sm:col-span-3">
                {[["Certificate ID", <span className="mono">{c.id}</span>], ["Student Name", c.studentName], ["Course", c.course], ["Institution", c.institution], ["Issue Date", c.issueDate]].map(([k, v], i) => (
                  <div key={i}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>
                ))}
              </dl>
              <div className="sm:col-span-2"><VerifyTimeline revoked={!ok} /></div>
            </div>
          </div>
        )}
        <p className="mt-6 text-center text-xs font-semibold tracking-wider text-muted-foreground">DEMO VERIFICATION · result based on prototype records</p>
        <div className="mt-4"><ComingSoon /></div>
      </main>
    </div>
  );
}
