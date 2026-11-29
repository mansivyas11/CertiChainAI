import { CheckCircle2, Circle } from "lucide-react";

export function VerifyTimeline({
  revoked,
  label,
  chainStatus,
  hasFingerprint = true,
}: {
  revoked?: boolean;
  label?: string;
  chainStatus?: string | undefined;
  hasFingerprint?: boolean;
}) {
  const items = [
    { t: "Certificate Created", done: true },
    { t: "Record Found in Issuer Database", done: true },
    {
      t: hasFingerprint ? "PDF SHA-256 Fingerprint Stored" : "PDF Fingerprint Unavailable",
      done: hasFingerprint,
    },
    {
      t:
        chainStatus === "CONFIRMED"
          ? "Blockchain Proof Confirmed"
          : chainStatus === "PENDING"
            ? "Blockchain Proof Pending"
            : "Blockchain Proof Not Verified",
      done: chainStatus === "CONFIRMED",
    },
    {
      t: revoked ? `Verification Failed — ${label ?? "Revoked"}` : "Verification Completed",
      done: !revoked,
    },
  ];
  return (
    <ol className="relative space-y-5 border-l-2 border-dashed pl-6">
      {items.map((i) => (
        <li key={i.t} className="relative">
          <span className="absolute -left-[34px] top-0 bg-card">
            {i.done ? (
              <CheckCircle2 className="h-5 w-5 text-success" />
            ) : (
              <Circle className="h-5 w-5 text-muted-foreground" />
            )}
          </span>
          <p className={`text-sm font-semibold ${i.done ? "" : "text-muted-foreground"}`}>{i.t}</p>
        </li>
      ))}
    </ol>
  );
}
