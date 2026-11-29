import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { AlertTriangle, Hash, QrCode, SearchX, ShieldCheck, Upload } from "lucide-react";
import { FloatingWords, Spinner } from "@/components/brand";
import { FormError } from "@/components/auth-layout";
import { PublicHeader } from "@/components/public-header";
import { useServerFn } from "@tanstack/react-start";
import {
  verifyCertificate,
  verifyPdf,
  type PdfCheck,
  type VerifyResult,
} from "@/lib/certichain.functions";
import { explainPublicVerification } from "@/lib/certificate-intelligence.functions";
import { seo } from "@/lib/seo";

const QrCamera = lazy(() => import("@/components/qr-camera"));

export const Route = createFileRoute("/verify/")({
  head: () =>
    seo(
      "Verify a Certificate",
      "Confirm the authenticity of an educational credential in seconds.",
    ),
  component: Verify,
});

type Tab = "id" | "upload" | "qr";
type PdfRes = { check: PdfCheck; uploadedSha256?: string; record?: VerifyResult };

const toBase64 = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });

function Verify() {
  const verify = useServerFn(verifyCertificate);
  const checkFile = useServerFn(verifyPdf);
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("id");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdf, setPdf] = useState<PdfRes | null>(null);

  const run = async (id: string | undefined, notFound: string) => {
    setLoading(true);
    setError(null);
    try {
      const r = id ? await verify({ data: { code: id } }) : { found: false };
      setLoading(false);
      if (!r.found || !("code" in r) || !r.code) {
        if (id?.trim())
          return navigate({ to: "/verify/$certificateId", params: { certificateId: id.trim() } });
        return setError(notFound);
      }
      navigate({ to: "/verify/$certificateId", params: { certificateId: r.code } });
    } catch {
      setLoading(false);
      setError("The certificate could not be verified.");
    }
  };

  const checkPdf = async (f: File) => {
    setError(null);
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf")
      return setError("Please upload the certificate PDF file.");
    if (f.size > 10 * 1024 * 1024) return setError("That file is larger than 10 MB.");
    setLoading(true);
    try {
      const code = f.name.toUpperCase().match(/CC-\d{4}-[A-Z0-9]{6,8}/)?.[0];
      const r = await checkFile({ data: { fileBase64: await toBase64(f), code } });
      if (r.check === "unprocessable") setError("This file couldn't be read as a PDF.");
      else setPdf(r);
    } catch {
      setError("The certificate could not be verified. Please try again.");
    }
    setLoading(false);
  };

  const tabs = [
    { k: "id", l: "Certificate ID", i: Hash },
    { k: "upload", l: "Upload Certificate", i: Upload },
    { k: "qr", l: "QR Code", i: QrCode },
  ] as const;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <FloatingWords />
      <PublicHeader />
      <main className="relative z-10 mx-auto max-w-2xl px-4 pb-20 pt-10 sm:pt-16">
        <h1 className="text-center text-4xl font-bold sm:text-5xl">Verify a Certificate</h1>
        <p className="mt-3 text-center text-muted-foreground">
          Confirm the authenticity of an educational credential in seconds.
        </p>
        <p className="mt-2 text-center">
          <span className="eyebrow">Checked against issuer records</span>
        </p>
        <div className="card mt-10 p-2 sm:p-3">
          <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
            {tabs.map(({ k, l, i: Icon }) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => {
                  setTab(k);
                  setError(null);
                }}
                className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-xs font-semibold transition sm:flex-row sm:justify-center sm:text-sm ${tab === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                <Icon className="h-4 w-4" /> {l}
              </button>
            ))}
          </div>
          <div className="p-4 sm:p-6">
            {tab === "id" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(
                    String(new FormData(e.currentTarget).get("cid")),
                    "We couldn't find a certificate with that ID.",
                  );
                }}
                className="space-y-4"
              >
                <label htmlFor="cid" className="field-label">
                  Certificate ID
                </label>
                <input
                  id="cid"
                  name="cid"
                  className="field mono"
                  placeholder="Enter Certificate ID"
                  required
                />
                <FormError msg={error} />
                <button className="btn btn-primary w-full" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner /> Verifying certificate...
                    </>
                  ) : (
                    "Verify Certificate"
                  )}
                </button>
              </form>
            )}
            {tab === "upload" && (
              <div className="space-y-4">
                {!pdf ? (
                  <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition hover:border-success hover:bg-success-soft/40">
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <span className="font-semibold">Upload Certificate PDF</span>
                    <span className="text-xs text-muted-foreground">
                      PDF up to 10 MB · we compare its SHA-256 fingerprint with the issuer's record
                    </span>
                    <input
                      type="file"
                      className="sr-only"
                      accept="application/pdf,.pdf"
                      disabled={loading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) checkPdf(f);
                      }}
                    />
                  </label>
                ) : (
                  <PdfResult r={pdf} onReset={() => setPdf(null)} />
                )}
                {loading && (
                  <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Spinner /> Checking file fingerprint...
                  </p>
                )}
                <FormError msg={error} />
              </div>
            )}
            {tab === "qr" && (
              <div className="space-y-4 text-center">
                <Suspense fallback={<Spinner />}>
                  <QrCamera
                    onCode={(code) => {
                      void run(code, "We couldn't find a certificate with that QR code.");
                    }}
                  />
                </Suspense>
                {loading && (
                  <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Spinner /> Verifying certificate…
                  </p>
                )}
                <FormError msg={error} />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function PdfResult({ r, onReset }: { r: PdfRes; onReset: () => void }) {
  const rec = r.record;
  const genuine = r.check === "match" && rec?.status === "ACTIVE";
  const view =
    r.check === "not_found"
      ? {
          tone: "bg-muted",
          Icon: SearchX,
          title: "No matching certificate",
          body: "This file doesn't match any certificate issued through CertiChain AI.",
        }
      : r.check === "mismatch"
        ? {
            tone: "bg-destructive-soft text-destructive",
            Icon: AlertTriangle,
            title: "File has been altered",
            body: "This PDF is different from the one the institution issued. Do not trust it.",
          }
        : r.check === "no_fingerprint"
          ? {
              tone: "bg-warning-soft text-warning",
              Icon: AlertTriangle,
              title: "No fingerprint on record",
              body: "The certificate exists, but no original PDF was stored to compare against.",
            }
          : genuine
            ? {
                tone: "bg-success-soft text-success",
                Icon: ShieldCheck,
                title: "Genuine & unaltered",
                body: "This file exactly matches the institution's original.",
              }
            : {
                tone: "bg-warning-soft text-warning",
                Icon: AlertTriangle,
                title:
                  rec?.status === "REVOKED"
                    ? "Original file, but revoked"
                    : "Original file, but expired",
                body: "The file is unaltered, but the certificate is no longer valid.",
              };
  const { Icon } = view;
  return (
    <div className="overflow-hidden rounded-xl border animate-fade-in">
      <div className={`flex items-center gap-3 p-4 ${view.tone}`}>
        <Icon className="h-8 w-8 shrink-0" />
        <div>
          <p className="font-bold">{view.title}</p>
          <p className="text-sm opacity-80">{view.body}</p>
        </div>
      </div>
      <div className="space-y-3 p-4 text-sm">
        {rec?.found && (
          <dl className="grid grid-cols-2 gap-3">
            {[
              ["Certificate ID", rec.code],
              ["Student", rec.studentName],
              ["Course", rec.course],
              ["Institution", rec.institution],
              ["Issue Date", rec.issueDate],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-semibold break-words">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {r.uploadedSha256 && (
          <div>
            <p className="text-xs text-muted-foreground">Uploaded file fingerprint</p>
            <p className="mono break-all text-xs">{r.uploadedSha256}</p>
          </div>
        )}
        {r.check === "mismatch" && rec?.sha256 && (
          <div>
            <p className="text-xs text-muted-foreground">Expected fingerprint</p>
            <p className="mono break-all text-xs">{rec.sha256}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          {rec?.code && (
            <Link
              to="/verify/$certificateId"
              params={{ certificateId: rec.code }}
              className="btn btn-primary btn-sm"
            >
              View full record
            </Link>
          )}
          <button className="btn btn-ghost btn-sm" onClick={onReset}>
            Check another file
          </button>
        </div>
        {r.uploadedSha256 && (
          <PdfExplanation
            {...(rec?.code ? { certificateId: rec.code } : {})}
            uploadedSha256={r.uploadedSha256}
          />
        )}
      </div>
    </div>
  );
}

function PdfExplanation({
  certificateId,
  uploadedSha256,
}: {
  certificateId?: string;
  uploadedSha256: string;
}) {
  const explain = useServerFn(explainPublicVerification);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  const run = async (allowFreshAccessCheck = false) => {
    setLoading(true);
    setMessage(null);
    try {
      const result = await explain({
        data: { certificateId, uploadedSha256, allowFreshAccessCheck },
      });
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
        "An explanation is unavailable right now. The fingerprint result above is unchanged.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-label="AI explanation of uploaded PDF result" className="mt-4 border-t pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">Why this result?</h3>
          <p className="text-xs text-muted-foreground">
            The explanation cannot change the fingerprint or certificate status.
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
            "Explain this result"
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
