import { CheckCircle2, Circle } from "lucide-react";

export function VerifyTimeline({ revoked, label }: { revoked?: boolean; label?: string }) {
  const items = [
    { t: "Certificate Created", done: true },
    { t: "Record Found in Issuer Database", done: true },
    { t: "PDF SHA-256 Fingerprint Stored", done: true },
    { t: "Blockchain Proof — Coming Soon", done: false },
    { t: revoked ? `Verification Failed — ${label ?? "Revoked"}` : "Verification Completed", done: !revoked },
  ];
  return (
    <ol className="relative space-y-5 border-l-2 border-dashed pl-6">
      {items.map((i) => (
        <li key={i.t} className="relative">
          <span className="absolute -left-[34px] top-0 bg-card">
            {i.done ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5 text-muted-foreground" />}
          </span>
          <p className={`text-sm font-semibold ${i.done ? "" : "text-muted-foreground"}`}>{i.t}</p>
        </li>
      ))}
      <p className="text-xs text-muted-foreground">Blockchain verification will be connected in the next development stage.</p>
    </ol>
  );
}
