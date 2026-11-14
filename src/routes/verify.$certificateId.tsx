import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Clock, SearchX, ShieldCheck, XCircle } from "lucide-react";
import { FloatingWords, Spinner } from "@/components/brand";
import { PublicHeader } from "@/components/public-header";
import { VerifyTimeline } from "@/components/verify-timeline";
import { ComingSoon } from "@/components/coming-soon";
import { FingerprintBox } from "@/components/fingerprint";
import { verifyCertificate } from "@/lib/certichain.functions";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/verify/$certificateId")({
  head: ({ params }) => seo(`Verification ${params.certificateId}`, "Public verification result for an educational certificate."),
  component: Result,
});

function Result() {
  const { certificateId } = Route.useParams();
  const verify = useServerFn(verifyCertificate);
  const { data: r, isLoading, isError } = useQuery({ queryKey: ["verify", certificateId], queryFn: () => verify({ data: { code: certificateId } }), retry: false });
  const ok = r?.status === "ACTIVE";
  const tone = ok ? "bg-success-soft text-success" : r?.status === "EXPIRED" ? "bg-warning-soft text-warning" : "bg-destructive-soft text-destructive";
  const Icon = ok ? ShieldCheck : r?.status === "EXPIRED" ? Clock : XCircle;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <FloatingWords />
      <PublicHeader />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-20 pt-8">
        <Link to="/verify" className="btn btn-ghost btn-sm -ml-2 mb-4"><ArrowLeft className="h-4 w-4" /> Verify another</Link>
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground"><Spinner /> Verifying certificate...</div>
        ) : isError ? (
          <div className="card p-10 text-center"><p className="text-lg font-semibold">The certificate could not be verified.</p><p className="mt-1 text-sm text-muted-foreground">Please try again in a moment.</p></div>
        ) : !r?.found ? (
          <div className="card p-10 text-center">
            <SearchX className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-4 text-lg font-semibold">We couldn't find a certificate with that ID.</p>
            <p className="mono mt-1 text-sm text-muted-foreground">{certificateId}</p>
          </div>
        ) : (
          <div className="card overflow-hidden animate-fade-in">
            <div className={`flex items-center gap-4 p-6 ${tone}`}>
              <Icon className="h-10 w-10" />
              <div>
                <p className="font-display text-2xl font-bold">{ok ? "✓ Valid Certificate" : r.status === "EXPIRED" ? "Certificate Expired" : "Certificate Revoked"}</p>
                <p className="text-sm opacity-80">{ok ? "This credential matches the issuing institution's record." : r.status === "EXPIRED" ? "This certificate has passed its expiry date." : "This certificate has been revoked by the issuing institution and is not valid."}</p>
              </div>
            </div>
            <div className="grid gap-8 p-6 sm:grid-cols-5 sm:p-8">
              <dl className="space-y-4 sm:col-span-3">
                {([["Certificate ID", <span className="mono">{r.code}</span>], ["Student Name", r.studentName], ["Course", r.course], ["Certificate Type", r.type], ["Institution", r.institution], ["Issue Date", r.issueDate], ...(r.expiryDate ? [["Expiry Date", r.expiryDate]] : []), ...(r.revokedAt ? [["Revoked On", r.revokedAt.slice(0, 10)]] : [])] as [string, React.ReactNode][]).map(([k, v], i) => (
                  <div key={i}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>
                ))}
              </dl>
              <div className="space-y-5 sm:col-span-2"><VerifyTimeline revoked={!ok} label={r.status === "EXPIRED" ? "Expired" : "Revoked"} chainStatus={r.chain?.status} hasFingerprint={!!r.sha256} /><FingerprintBox hash={r.sha256} chain={r.chain} label="Stored PDF fingerprint" /><p className="text-xs text-muted-foreground">To confirm a PDF copy is unaltered, upload it on the Verify page.</p></div>
            </div>
          </div>
        )}
        <div className="mt-6"><ComingSoon /></div>
      </main>
    </div>
  );
}
