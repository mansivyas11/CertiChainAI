import { useState } from "react";
import { Copy, ExternalLink, Fingerprint, Link2 } from "lucide-react";
import { toast } from "sonner";
import type { ChainProof } from "@/lib/mock-data";

const explorer = (tx: string) => `https://lora.algokit.io/testnet/transaction/${tx}`;

export function ChainLine({ chain }: { chain?: ChainProof | null | undefined }) {
  if (!chain || chain.status === "NOT_CONFIGURED")
    return (
      <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <Link2 className="h-3.5 w-3.5" /> Blockchain proof: Algorand TestNet is not configured yet.
      </p>
    );
  if (chain.status === "CONFIRMED" && chain.txId)
    return (
      <div className="mt-3 space-y-1 text-xs">
        <p className="flex items-center gap-2 font-semibold text-success">
          <Link2 className="h-3.5 w-3.5" /> Anchored on Algorand TestNet
          {chain.round ? ` · round ${chain.round}` : ""}
        </p>
        <a
          href={explorer(chain.txId)}
          target="_blank"
          rel="noreferrer"
          className="mono flex items-center gap-1 break-all text-muted-foreground underline"
        >
          {chain.txId.slice(0, 20)}…<ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      </div>
    );
  if (chain.status === "PENDING")
    return (
      <p className="mt-3 flex items-center gap-2 text-xs text-warning">
        <Link2 className="h-3.5 w-3.5" /> Blockchain proof submitted, awaiting confirmation.
      </p>
    );
  if (chain.status === "UNAVAILABLE")
    return (
      <p className="mt-3 text-xs text-warning">
        Blockchain proof could not be independently checked right now.
      </p>
    );
  if (chain.status === "MISMATCH")
    return (
      <p className="mt-3 text-xs text-destructive">
        Blockchain proof does not match this certificate's issuer or fingerprint.
      </p>
    );
  return (
    <p className="mt-3 flex items-center gap-2 text-xs text-destructive">
      <Link2 className="h-3.5 w-3.5" /> Blockchain anchoring failed
      {chain.error ? `: ${chain.error}` : "."}
    </p>
  );
}

export function FingerprintBox({
  hash,
  label = "PDF SHA-256 fingerprint",
  chain,
}: {
  hash: string | null | undefined;
  label?: string;
  chain?: ChainProof | null | undefined;
}) {
  const [full, setFull] = useState(false);
  return (
    <div className="rounded-xl border bg-muted/50 p-4">
      <p className="flex items-center gap-2 text-xs font-bold tracking-wider text-muted-foreground">
        <Fingerprint className="h-3.5 w-3.5" /> {label.toUpperCase()}
      </p>
      {hash ? (
        <div className="mt-2 flex items-start gap-2">
          <button
            type="button"
            onClick={() => setFull(!full)}
            className="mono min-w-0 flex-1 break-all text-left text-xs"
            title="Show full hash"
          >
            {full ? hash : `${hash.slice(0, 24)}…${hash.slice(-8)}`}
          </button>
          <button
            type="button"
            aria-label="Copy fingerprint"
            className="btn btn-ghost btn-sm !min-h-7 !px-2"
            onClick={async () => {
              await navigator.clipboard.writeText(hash);
              toast.success("Fingerprint copied.");
            }}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          No PDF fingerprint recorded for this certificate.
        </p>
      )}
      <ChainLine chain={chain} />
    </div>
  );
}
