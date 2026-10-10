import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Hash, QrCode, Upload } from "lucide-react";
import { FloatingWords, Spinner } from "@/components/brand";
import { FormError } from "@/components/auth-layout";
import { PublicHeader } from "@/components/public-header";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/verify/")({
  head: () => seo("Verify a Certificate", "Confirm the authenticity of an educational credential in seconds."),
  component: Verify,
});

type Tab = "id" | "upload" | "qr";

function Verify() {
  const { findCertificate, certificates } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("id");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (id: string | undefined, notFound: string) => {
    setLoading(true); setError(null);
    await new Promise((r) => setTimeout(r, 900));
    setLoading(false);
    const c = id ? findCertificate(id) : undefined;
    if (!c) return setError(notFound);
    navigate({ to: "/verify/$certificateId", params: { certificateId: c.id } });
  };

  const tabs = [{ k: "id", l: "Certificate ID", i: Hash }, { k: "upload", l: "Upload Certificate", i: Upload }, { k: "qr", l: "QR Code", i: QrCode }] as const;

  return (
    <div className="relative min-h-screen overflow-hidden">
      <FloatingWords />
      <PublicHeader />
      <main className="relative z-10 mx-auto max-w-2xl px-4 pb-20 pt-10 sm:pt-16">
        <h1 className="text-center text-4xl font-bold sm:text-5xl">Verify a Certificate</h1>
        <p className="mt-3 text-center text-muted-foreground">Confirm the authenticity of an educational credential in seconds.</p>
        <p className="mt-2 text-center"><span className="eyebrow">Demo verification · prototype records</span></p>
        <div className="card mt-10 p-2 sm:p-3">
          <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
            {tabs.map(({ k, l, i: Icon }) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setError(null); }}
                className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-xs font-semibold transition sm:flex-row sm:justify-center sm:text-sm ${tab === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                <Icon className="h-4 w-4" /> {l}
              </button>
            ))}
          </div>
          <div className="p-4 sm:p-6">
            {tab === "id" && (
              <form onSubmit={(e) => { e.preventDefault(); run(String(new FormData(e.currentTarget).get("cid")), "We couldn't find a certificate with that ID."); }} className="space-y-4">
                <label htmlFor="cid" className="field-label">Certificate ID</label>
                <input id="cid" name="cid" className="field mono" placeholder="Enter Certificate ID" required />
                <p className="text-xs text-muted-foreground">Try a demo ID: <button type="button" className="mono font-semibold text-primary hover:underline" onClick={() => run("CC-2025-A7K2QX", "")}>CC-2025-A7K2QX</button></p>
                <FormError msg={error} />
                <button className="btn btn-primary w-full" disabled={loading}>{loading ? <><Spinner /> Verifying certificate...</> : "Verify Certificate"}</button>
              </form>
            )}
            {tab === "upload" && (
              <div className="space-y-4">
                <label className="flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition hover:border-success hover:bg-success-soft/40">
                  <Upload className="h-8 w-8 text-muted-foreground" />
                  <span className="font-semibold">Upload Certificate</span>
                  <span className="text-xs text-muted-foreground">PDF, PNG or TXT · demo reads the certificate ID from the file name</span>
                  <input type="file" className="sr-only" accept=".pdf,.png,.jpg,.txt" onChange={(e) => {
                    const name = e.target.files?.[0]?.name ?? "";
                    const id = certificates.find((c) => name.toUpperCase().includes(c.id))?.id;
                    run(id, "The certificate could not be verified.");
                  }} />
                </label>
                {loading && <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Spinner /> Verifying certificate...</p>}
                <FormError msg={error} />
              </div>
            )}
            {tab === "qr" && (
              <div className="space-y-4 text-center">
                <div className="relative mx-auto aspect-square w-full max-w-64 overflow-hidden rounded-2xl bg-ink">
                  {["left-4 top-4 border-l-4 border-t-4", "right-4 top-4 border-r-4 border-t-4", "bottom-4 left-4 border-b-4 border-l-4", "bottom-4 right-4 border-b-4 border-r-4"].map((p) => (
                    <span key={p} className={`absolute h-10 w-10 rounded-sm border-success ${p}`} />
                  ))}
                  <span className="animate-scan absolute inset-x-6 h-0.5 bg-success shadow-[0_0_16px_var(--success)]" />
                  <QrCode className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 text-ink-foreground/20" />
                </div>
                <p className="text-sm text-muted-foreground">Camera scanning arrives in a later stage.</p>
                <FormError msg={error} />
                <button className="btn btn-primary w-full" disabled={loading} onClick={() => run("CC-2025-B8R4TN", "The certificate could not be verified.")}>
                  {loading ? <><Spinner /> Verifying certificate...</> : "Simulate QR Scan"}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
