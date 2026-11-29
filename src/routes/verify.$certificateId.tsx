import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Clock, SearchX, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { FloatingWords, Spinner } from "@/components/brand";
import { PublicHeader } from "@/components/public-header";
import { VerifyTimeline } from "@/components/verify-timeline";
import { ComingSoon } from "@/components/coming-soon";
import { FingerprintBox } from "@/components/fingerprint";
import { verifyCertificate } from "@/lib/certichain.functions";
import { explainPublicVerification } from "@/lib/certificate-intelligence.functions";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/verify/$certificateId")({
  head: ({ params }) =>
    seo(
      `Verification ${params.certificateId}`,
      "Public verification result for an educational certificate.",
    ),
  component: Result,
});

function Result() {
  const { certificateId } = Route.useParams();
  const verify = useServerFn(verifyCertificate);
  const {
    data: r,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["verify", certificateId],
    queryFn: () => verify({ data: { code: certificateId } }),
    retry: false,
  });
  const ok = r?.status === "ACTIVE";
  const tone = ok
    ? "bg-success-soft text-success"
    : r?.status === "EXPIRED"
      ? "bg-warning-soft text-warning"
      : "bg-destructive-soft text-destructive";
  const Icon = ok ? ShieldCheck : r?.status === "EXPIRED" ? Clock : XCircle;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <FloatingWords />
      <PublicHeader />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-20 pt-8">
        <Link to="/verify" className="btn btn-ghost btn-sm -ml-2 mb-4">
          <ArrowLeft className="h-4 w-4" /> Verify another
        </Link>
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground">
            <Spinner /> Verifying certificate...
          </div>
        ) : isError ? (
          <div className="card p-10 text-center">
            <p className="text-lg font-semibold">The certificate could not be verified.</p>
            <p className="mt-1 text-sm text-muted-foreground">Please try again in a moment.</p>
          </div>
        ) : !r?.found ? (
          <div className="card p-10 text-center">
            <SearchX className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-4 text-lg font-semibold">NOT FOUND</p>
            <p className="mt-1 text-sm text-muted-foreground">
              We couldn't find a certificate with that ID.
            </p>
            <p className="mono mt-1 text-sm text-muted-foreground">{certificateId}</p>
            <div className="mx-auto mt-6 max-w-lg text-left">
              <ExplainResult certificateId={certificateId} found={false} />
            </div>
          </div>
        ) : (
          <div className="card overflow-hidden animate-fade-in">
            <div className={`flex items-center gap-4 p-6 ${tone}`}>
              <Icon className="h-10 w-10" />
              <div>
                <p className="font-display text-2xl font-bold">
                  {ok
                    ? "ACTIVE"
                    : r.status === "EXPIRED"
                      ? "EXPIRED"
                      : "REVOKED"}
                </p>
                <p className="text-sm opacity-80">
                  {ok
                    ? "This credential matches the issuing institution's active record."
                    : r.status === "EXPIRED"
                      ? "This certificate has passed its expiry date."
                      : "This certificate has been revoked by the issuing institution and is not valid."}
                </p>
              </div>
            </div>
            <div className="grid gap-8 p-6 sm:grid-cols-5 sm:p-8">
              <dl className="space-y-4 sm:col-span-3">
                {(
                  [
                    ["Certificate ID", <span className="mono">{r.code}</span>],
                    ["Student Name", r.studentName],
                    ["Course", r.course],
                    ["Certificate Type", r.type],
                    ["Institution", r.institution],
                    ["Issue Date", r.issueDate],
                    ...(r.expiryDate ? [["Expiry Date", r.expiryDate]] : []),
                    ...(r.revokedAt ? [["Revoked On", r.revokedAt.slice(0, 10)]] : []),
                  ] as [string, React.ReactNode][]
                ).map(([k, v], i) => (
                  <div key={i}>
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="mt-0.5 font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="space-y-5 sm:col-span-2">
                <VerifyTimeline
                  revoked={!ok}
                  label={r.status === "EXPIRED" ? "Expired" : "Revoked"}
                  chainStatus={r.chain?.status}
                  hasFingerprint={!!r.sha256}
                />
                <FingerprintBox hash={r.sha256} chain={r.chain} label="Stored PDF fingerprint" />
                <p className="text-xs text-muted-foreground">
                  To confirm a PDF copy is unaltered, upload it on the Verify page.
                </p>
              </div>
            </div>
            <section
              aria-label="Separate verification checks"
              className="grid gap-4 border-t p-6 sm:grid-cols-2 sm:p-8"
            >
              <VerificationFact
                title="Issuer record"
                result="Record found"
                detail="Certificate details are shown from the issuer's stored record."
              />
              <VerificationFact
                title="PDF fingerprint"
                result={r.sha256 ? "Fingerprint stored" : "Unavailable"}
                detail={
                  r.sha256
                    ? "An uploaded PDF must be compared separately to confirm an exact file match."
                    : "No original PDF fingerprint is stored for comparison."
                }
              />
              <VerificationFact
                title="Certificate status"
                result={r.status ?? "Unavailable"}
                detail={
                  r.status === "REVOKED"
                    ? "The issuing institution has revoked this certificate."
                    : r.status === "EXPIRED"
                      ? "The expiry date on the issuer's record has passed."
                      : "This status reflects the issuer's current record."
                }
              />
              <VerificationFact
                title="Algorand proof"
                result={chainLabel(r.chain?.status)}
                detail={chainDetail(r.chain?.status)}
              />
            </section>
            <div className="border-t px-6 py-4 text-xs text-muted-foreground sm:px-8">
              AI explanations describe these checks only. They do not change the issuer record or
              determine authenticity.
            </div>
            <div className="px-6 pb-6 sm:px-8">
              <ExplainResult
                certificateId={certificateId}
                found
                status={r.status ?? null}
                hasFingerprint={!!r.sha256}
                blockchain={r.chain?.status ?? "UNAVAILABLE"}
              />
            </div>
          </div>
        )}
        <div className="mt-6">
          <ComingSoon />
        </div>
      </main>
    </div>
  );
}

function chainLabel(status?: string) {
  if (status === "CONFIRMED") return "Confirmed";
  if (status === "PENDING") return "Pending";
  if (status === "MISMATCH") return "Mismatch";
  if (status === "UNAVAILABLE") return "Unavailable";
  return "Not configured";
}

function chainDetail(status?: string) {
  if (status === "CONFIRMED")
    return "The public proof was checked against the certificate fingerprint.";
  if (status === "PENDING") return "The proof has not been confirmed yet.";
  if (status === "MISMATCH") return "The public proof differs from the stored certificate details.";
  if (status === "UNAVAILABLE") return "The proof could not be checked on the network right now.";
  return "No blockchain proof is available for this certificate.";
}

function VerificationFact({
  title,
  result,
  detail,
}: {
  title: string;
  result: string;
  detail: string;
}) {
  return (
    <div className="border-l-2 border-primary pl-3">
      <p className="text-xs font-semibold uppercase text-muted-foreground">{title}</p>
      <p className="mt-1 font-semibold">{result}</p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

function ExplainResult({
  certificateId,
  found,
  status = null,
  hasFingerprint = false,
  blockchain = "UNAVAILABLE",
}: {
  certificateId: string;
  found: boolean;
  status?: "ACTIVE" | "REVOKED" | "EXPIRED" | null;
  hasFingerprint?: boolean;
  blockchain?: string;
}) {
  const explain = useServerFn(explainPublicVerification);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);

  const run = async (allowFreshAccessCheck = false) => {
    setLoading(true);
    setMessage(null);
    try {
      const result = await explain({ data: { certificateId, allowFreshAccessCheck } });
      if (result.status === "ready") {
        setAnswer(result.explanation);
        setBlocked(false);
      } else {
        setMessage(result.message);
        setBlocked(result.status === "blocked");
        setAnswer(null);
      }
    } catch {
      setMessage(
        "An explanation is unavailable right now. The verification results above are unchanged.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-label="AI explanation" className="border-t pt-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> Explanation
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A plain-language summary of the checks shown above.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={loading}
          onClick={() => void run()}
        >
          {loading ? (
            <>
              <Spinner /> Preparing…
            </>
          ) : answer ? (
            "Explain again"
          ) : (
            "Explain these results"
          )}
        </button>
      </div>
      {message && (
        <p role="status" className="mt-3 rounded-md bg-muted p-3 text-sm">
          {message}
        </p>
      )}
      {blocked && (
        <button
          type="button"
          className="btn btn-ghost btn-sm mt-2"
          disabled={loading}
          onClick={() => void run(true)}
        >
          Check AI access again
        </button>
      )}
      {answer && <p className="mt-3 rounded-md bg-muted p-3 text-sm leading-relaxed">{answer}</p>}
    </section>
  );
}
