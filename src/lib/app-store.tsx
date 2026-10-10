// Prototype auth + data store (localStorage). NOT production-secure.
// Stage 2 will replace this provider with real backend auth & database calls.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEMO_PASSWORD, demoInstitution, demoStudent, mockFingerprint, newCertificateId, seedActivity, seedCertificates, seedStudents,
  type Activity, type Certificate, type Role, type Student, type User,
} from "./mock-data";

const KEY = "certichain.v1";
interface Persisted { user: User | null; students: Student[]; certificates: Certificate[]; activity: Activity[]; institutions: (User & { password: string })[] }

interface Ctx extends Persisted {
  hydrated: boolean;
  isAuthenticated: boolean;
  hasRole: (r: Role) => boolean;
  login: (role: Role, identifier: string, password: string) => Promise<boolean>;
  loginDemo: (role: Role) => void;
  registerInstitution: (u: { name: string; institutionId: string; email: string; admin: string; password: string }) => Promise<void>;
  logout: () => void;
  addStudent: (s: Omit<Student, "status">) => void;
  issueCertificate: (c: Omit<Certificate, "id" | "status" | "fingerprint">) => Promise<Certificate>;
  setStatus: (id: string, status: Certificate["status"]) => void;
  findCertificate: (id: string) => Certificate | undefined;
}

const initial: Persisted = { user: null, students: seedStudents, certificates: seedCertificates, activity: seedActivity, institutions: [] };
const AppCtx = createContext<Ctx | null>(null);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setState({ ...initial, ...JSON.parse(raw) });
    } catch { /* ignore */ }
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) localStorage.setItem(KEY, JSON.stringify(state)); }, [state, hydrated]);

  const pushActivity = (a: Activity, s: Persisted): Activity[] => [a, ...s.activity].slice(0, 8);

  const login = useCallback(async (role: Role, identifier: string, password: string) => {
    await wait(700);
    const id = identifier.trim().toLowerCase();
    if (role === "INSTITUTION") {
      const custom = state.institutions.find((i) => i.email.toLowerCase() === id && i.password === password);
      const match = custom ?? (id === demoInstitution.email && password === DEMO_PASSWORD ? demoInstitution : null);
      if (!match) return false;
      const { ...u } = match as User & { password?: string }; delete u.password;
      setState((s) => ({ ...s, user: u }));
      return true;
    }
    const st = state.students.find((s) => s.email.toLowerCase() === id || s.id.toLowerCase() === id);
    if (!st || password !== DEMO_PASSWORD) return false;
    setState((s) => ({ ...s, user: { id: st.id, name: st.name, email: st.email, role: "STUDENT", institution: demoStudent.institution, studentId: st.id, course: st.course } }));
    return true;
  }, [state.institutions, state.students]);

  const value = useMemo<Ctx>(() => ({
    ...state,
    hydrated,
    isAuthenticated: !!state.user,
    hasRole: (r) => state.user?.role === r,
    login,
    loginDemo: (role) => setState((s) => ({ ...s, user: role === "INSTITUTION" ? demoInstitution : demoStudent })),
    registerInstitution: async (u) => {
      await wait(900);
      setState((s) => ({ ...s, institutions: [...s.institutions, { id: u.institutionId, name: u.admin, email: u.email, role: "INSTITUTION", institution: u.name, password: u.password }] }));
    },
    logout: () => setState((s) => ({ ...s, user: null })),
    addStudent: (st) => setState((s) => ({
      ...s, students: [{ ...st, status: "Invited" }, ...s.students],
      activity: pushActivity({ kind: "added", text: `${st.name} added to ${st.course}`, time: "Just now" }, s),
    })),
    issueCertificate: async (input) => {
      await wait(1200);
      const id = newCertificateId();
      const cert: Certificate = { ...input, id, status: "ACTIVE", fingerprint: mockFingerprint(id + input.studentId) };
      setState((s) => ({ ...s, certificates: [cert, ...s.certificates],
        activity: pushActivity({ kind: "issued", text: `${input.type} issued to ${input.studentName}`, time: "Just now" }, s) }));
      return cert;
    },
    setStatus: (id, status) => setState((s) => ({
      ...s, certificates: s.certificates.map((c) => (c.id === id ? { ...c, status } : c)),
      activity: pushActivity({ kind: status === "REVOKED" ? "revoked" : "verified", text: `${id} ${status === "REVOKED" ? "revoked by admin" : "marked verified"}`, time: "Just now" }, s),
    })),
    findCertificate: (id) => state.certificates.find((c) => c.id.toLowerCase() === id.trim().toLowerCase()),
  }), [state, hydrated, login]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export function verifyUrl(id: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/verify/${id}`;
}

export function downloadCertificate(c: Certificate) {
  const text = `CertiChain AI — DEMO CERTIFICATE\n\nCertificate ID: ${c.id}\nStudent: ${c.studentName} (${c.studentId})\nCourse: ${c.course}\nType: ${c.type}\nInstitution: ${c.institution}\nIssue date: ${c.issueDate}\nStatus: ${c.status}\nDemo fingerprint (not SHA-256): ${c.fingerprint}\n\nVerify at: ${verifyUrl(c.id)}\n\nThis is a prototype document. Blockchain anchoring arrives in a later stage.`;
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${c.id}.txt`; a.click();
  URL.revokeObjectURL(url);
}
