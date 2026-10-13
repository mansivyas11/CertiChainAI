import { useState } from "react";
import { Copy, Fingerprint, Link2 } from "lucide-react";
import { toast } from "sonner";

export function FingerprintBox({ hash, label = "PDF SHA-256 fingerprint" }: { hash: string | null | undefined; label?: string }) {
  const [full, setFull] = useState(false);
  return (
    <div className="rounded-xl border bg-muted/50 p-4">
      <p className="flex items-center gap-2 text-xs font-bold tracking-wider text-muted-foreground"><Fingerprint className="h-3.5 w-3.5" /> {label.toUpperCase()}</p>
      {hash ? (
        <div className="mt-2 flex items-start gap-2">
          <button type="button" onClick={() => setFull(!full)} className="mono min-w-0 flex-1 break-all text-left text-xs" title="Show full hash">
            {full ? hash : `${hash.slice(0, 24)}…${hash.slice(-8)}`}
          </button>
          <button type="button" aria-label="Copy fingerprint" className="btn btn-ghost btn-sm !min-h-7 !px-2" onClick={async () => { await navigator.clipboard.writeText(hash); toast.success("Fingerprint copied."); }}><Copy className="h-3.5 w-3.5" /></button>
        </div>
      ) : <p className="mt-2 text-sm text-muted-foreground">No PDF fingerprint recorded for this certificate.</p>}
      <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Link2 className="h-3.5 w-3.5" /> Blockchain anchoring: Coming in the next stage</p>
    </div>
  );
}
