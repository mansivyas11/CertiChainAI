// Stage 1 mock data. Replace with backend calls in Stage 2.
export type Role = "INSTITUTION" | "STUDENT";
export type CertStatus = "ACTIVE" | "VERIFIED" | "REVOKED";

export interface User { id: string; name: string; email: string; role: Role; institution: string; studentId?: string; course?: string }
export interface Student { id: string; name: string; email: string; course: string; year: number; status: "Active" | "Invited" }
export interface Certificate {
  id: string; studentId: string; studentName: string; course: string; institution: string;
  type: string; issueDate: string; expiryDate?: string | undefined; status: CertStatus; fingerprint: string;
}
export interface Activity { kind: "issued" | "verified" | "added" | "revoked"; text: string; time: string }

export const INSTITUTION_NAME = "St. Xavier's Institute of Technology";
export const DEMO_PASSWORD = "demo1234";

export const demoInstitution: User = {
  id: "INST-001", name: "Institution Admin", email: "admin@stxavier.edu", role: "INSTITUTION", institution: INSTITUTION_NAME,
};
export const demoStudent: User = {
  id: "STU-2024-001", name: "Aarav Mehta", email: "aarav.mehta@student.edu", role: "STUDENT",
  institution: INSTITUTION_NAME, studentId: "STU-2024-001", course: "B.Tech Computer Science",
};

// Mock "fingerprint" — NOT real SHA-256. Real hashing arrives in Stage 3.
export function mockFingerprint(seed: string) {
  let h = 2166136261;
  let out = "";
  for (let r = 0; r < 8; r++) {
    for (const c of seed + r) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    out += (h >>> 0).toString(16).padStart(8, "0");
  }
  return out;
}

export function newCertificateId() {
  return `CC-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

export const seedStudents: Student[] = [
  { id: "STU-2024-001", name: "Aarav Mehta", email: "aarav.mehta@student.edu", course: "B.Tech Computer Science", year: 2021, status: "Active" },
  { id: "STU-2024-002", name: "Priya Nair", email: "priya.nair@student.edu", course: "B.Sc Data Science", year: 2022, status: "Active" },
  { id: "STU-2024-003", name: "Rohan Gupta", email: "rohan.gupta@student.edu", course: "MBA Finance", year: 2023, status: "Active" },
  { id: "STU-2024-004", name: "Ananya Iyer", email: "ananya.iyer@student.edu", course: "B.Des Communication", year: 2022, status: "Invited" },
  { id: "STU-2024-005", name: "Kabir Singh", email: "kabir.singh@student.edu", course: "B.Tech Electronics", year: 2021, status: "Active" },
];

const c = (id: string, s: Student | undefined, type: string, issueDate: string, status: CertStatus, course?: string): Certificate => ({
  id, studentId: s!.id, studentName: s!.name, course: course ?? s!.course, institution: INSTITUTION_NAME, type, issueDate, status, fingerprint: mockFingerprint(id),
});

export const seedCertificates: Certificate[] = [
  c("CC-2025-A7K2QX", seedStudents[0], "Degree Certificate", "2025-06-14", "VERIFIED"),
  c("CC-2025-M3P9LD", seedStudents[0], "Course Completion", "2025-02-02", "ACTIVE", "Applied Machine Learning"),
  c("CC-2025-B8R4TN", seedStudents[1], "Degree Certificate", "2025-06-14", "VERIFIED"),
  c("CC-2025-H2W6ZE", seedStudents[2], "Diploma", "2025-04-20", "ACTIVE"),
  c("CC-2024-Q5J1VC", seedStudents[4], "Course Completion", "2024-11-08", "REVOKED", "Embedded Systems Lab"),
  c("CC-2025-F9T3YU", seedStudents[4], "Degree Certificate", "2025-06-14", "ACTIVE"),
];

export const seedActivity: Activity[] = [
  { kind: "issued", text: "Degree Certificate issued to Priya Nair", time: "2 hours ago" },
  { kind: "verified", text: "CC-2025-A7K2QX verified by an employer", time: "5 hours ago" },
  { kind: "added", text: "Ananya Iyer added to B.Des Communication", time: "Yesterday" },
  { kind: "revoked", text: "CC-2024-Q5J1VC revoked by admin", time: "3 days ago" },
];
