// Shared UI types (data now comes from Lovable Cloud via app-store).
export type Role = "INSTITUTION" | "STUDENT";
export type CertStatus = "ACTIVE" | "REVOKED" | "EXPIRED";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  institution: string;
  studentId?: string | undefined;
  course?: string | undefined;
}
export interface Student {
  dbId: string;
  id: string;
  name: string;
  email: string;
  course: string;
  year: number;
  status: "Active" | "Invited";
}
export interface Certificate {
  dbId: string;
  id: string;
  studentDbId: string;
  studentId: string;
  studentName: string;
  course: string;
  institution: string;
  type: string;
  issueDate: string;
  expiryDate?: string | undefined;
  status: CertStatus;
  createdAt: string;
  sha256: string | null;
  chain?: ChainProof;
  grade: string | null;
  description: string | null;
}
export interface Activity {
  kind: "issued" | "verified" | "added" | "revoked";
  text: string;
  time: string;
}

export function computeStatus(status: string, expiry?: string | null): CertStatus {
  if (status === "revoked") return "REVOKED";
  if (expiry && expiry < new Date().toISOString().slice(0, 10)) return "EXPIRED";
  return "ACTIVE";
}

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export interface ChainProof {
  status: string;
  txId: string | null;
  network: string | null;
  round: number | null;
  error?: string | null;
}
