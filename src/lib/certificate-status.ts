export type PublicCertificateStatus = "ACTIVE" | "REVOKED" | "EXPIRED";

export function certificatePublicStatus(
  status: "active" | "revoked",
  expiryDate: string | null,
  today = new Date().toISOString().slice(0, 10),
): PublicCertificateStatus {
  if (status === "revoked") return "REVOKED";
  return expiryDate && expiryDate < today ? "EXPIRED" : "ACTIVE";
}
