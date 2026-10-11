// App data + auth backed by Lovable Cloud. Access is enforced by database policies.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { inviteStudent } from "./certichain.functions";
import { computeStatus, timeAgo, type Activity, type Certificate, type Role, type Student, type User } from "./mock-data";

interface Ctx {
  hydrated: boolean; loading: boolean; user: User | null; students: Student[]; certificates: Certificate[]; activity: Activity[];
  isAuthenticated: boolean; hasRole: (r: Role) => boolean;
  login: (role: Role, email: string, password: string) => Promise<string | null>;
  registerInstitution: (u: { name: string; institutionId: string; email: string; admin: string; password: string }) => Promise<string | null>;
  requestPasswordReset: (email: string) => Promise<string | null>;
  logout: () => Promise<void>;
  addStudent: (s: { code: string; name: string; email: string; course: string; year: number }) => Promise<{ error?: string; warning?: string | null }>;
  issueCertificate: (c: { studentDbId: string; course: string; type: string; issueDate: string; expiryDate?: string | undefined }) => Promise<Certificate | string>;
  revoke: (dbId: string) => Promise<string | null>;
  findCertificate: (code: string) => Certificate | undefined;
  refresh: () => Promise<void>;
}

const AppCtx = createContext<Ctx | null>(null);
const CERT_SELECT = "id, certificate_code, course, certificate_type, issue_date, expiry_date, status, created_at, student_id, students(student_code, full_name), institutions(name)";

type CertRow = {
  id: string; certificate_code: string; course: string; certificate_type: string; issue_date: string; expiry_date: string | null;
  status: string; created_at: string; student_id: string; students: { student_code: string; full_name: string } | null; institutions: { name: string } | null;
};
const mapCert = (r: CertRow): Certificate => ({
  dbId: r.id, id: r.certificate_code, studentDbId: r.student_id, studentId: r.students?.student_code ?? "", studentName: r.students?.full_name ?? "",
  course: r.course, institution: r.institutions?.name ?? "", type: r.certificate_type, issueDate: r.issue_date,
  expiryDate: r.expiry_date ?? undefined, status: computeStatus(r.status, r.expiry_date), createdAt: r.created_at,
});

async function loadAll(uid: string, email: string) {
  const [{ data: roles }, { data: profile }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", uid),
    supabase.from("profiles").select("full_name, institution_id").eq("id", uid).maybeSingle(),
  ]);
  const isAdmin = roles?.some((r) => r.role === "institution_admin");
  const isStudent = roles?.some((r) => r.role === "student");
  if (!isAdmin && !isStudent) return null;
  const { data: inst } = profile?.institution_id
    ? await supabase.from("institutions").select("name").eq("id", profile.institution_id).maybeSingle() : { data: null };
  const { data: certs } = await supabase.from("certificates").select(CERT_SELECT).order("created_at", { ascending: false });
  const certificates = ((certs ?? []) as unknown as CertRow[]).map(mapCert);
  if (isAdmin) {
    const { data: st } = await supabase.from("students").select("*").order("created_at", { ascending: false });
    const students: Student[] = (st ?? []).map((s) => ({ dbId: s.id, id: s.student_code, name: s.full_name, email: s.email, course: s.course, year: s.enrollment_year, status: s.profile_id ? "Active" : "Invited" }));
    const user: User = { id: uid, name: profile?.full_name || "Institution Admin", email, role: "INSTITUTION", institution: inst?.name ?? "" };
    return { user, students, certificates, studentRows: st ?? [] };
  }
  const { data: me } = await supabase.from("students").select("*").eq("profile_id", uid).maybeSingle();
  const user: User = { id: uid, name: me?.full_name ?? profile?.full_name ?? "Student", email, role: "STUDENT", institution: inst?.name ?? "", studentId: me?.student_code, course: me?.course };
  return { user, students: [] as Student[], certificates, studentRows: [] };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const invite = useServerFn(inviteStudent);

  const reload = useCallback(async () => {
    const { data: { user: au } } = await supabase.auth.getUser();
    if (!au) { setUser(null); setStudents([]); setCertificates([]); setActivity([]); return; }
    setLoading(true);
    const res = await loadAll(au.id, au.email ?? "");
    setLoading(false);
    if (!res) { setUser(null); return; }
    setUser(res.user); setStudents(res.students); setCertificates(res.certificates);
    const acts = [
      ...res.certificates.map((c) => ({ at: c.createdAt, a: { kind: c.status === "REVOKED" ? "revoked" : "issued", text: `${c.type} ${c.status === "REVOKED" ? "(revoked)" : "issued"} — ${c.studentName}`, time: timeAgo(c.createdAt) } as Activity })),
      ...res.studentRows.map((s) => ({ at: s.created_at, a: { kind: "added", text: `${s.full_name} added to ${s.course}`, time: timeAgo(s.created_at) } as Activity })),
    ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 8).map((x) => x.a);
    setActivity(acts);
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(() => { void reload(); }, 0);
    });
    reload().finally(() => setHydrated(true));
    return () => sub.subscription.unsubscribe();
  }, [reload]);

  const value = useMemo<Ctx>(() => ({
    hydrated, loading, user, students, certificates, activity,
    isAuthenticated: !!user, hasRole: (r) => user?.role === r,
    login: async (role, email, password) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error || !data.user) return error?.message.includes("confirm") ? "Please confirm your email address first." : "Email or password is incorrect.";
      const res = await loadAll(data.user.id, data.user.email ?? "");
      if (!res || res.user.role !== role) {
        await supabase.auth.signOut();
        return role === "INSTITUTION" ? "This account isn't an institution account." : "This account isn't a student account.";
      }
      await reload();
      return null;
    },
    registerInstitution: async (u) => {
      const { error } = await supabase.auth.signUp({
        email: u.email.trim(), password: u.password,
        options: {
          emailRedirectTo: `${window.location.origin}/institution/login`,
          data: { signup_type: "institution", institution_name: u.name.trim(), institution_code: u.institutionId.trim(), full_name: u.admin.trim() },
        },
      });
      if (!error) return null;
      if (/database|saving/i.test(error.message)) return "That Institution ID is already registered.";
      if (/registered|exists/i.test(error.message)) return "An account with this email already exists.";
      return error.message;
    },
    requestPasswordReset: async (email) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
      return error ? "We couldn't send the reset email. Please try again." : null;
    },
    logout: async () => { await supabase.auth.signOut(); setUser(null); },
    addStudent: async (s) => {
      try {
        const r = await invite({ data: s });
        if (!r.ok) return { error: r.error };
        await reload();
        return { warning: r.warning };
      } catch { return { error: "We couldn't add this student. Please try again." }; }
    },
    issueCertificate: async (c) => {
      const { data: inst } = await supabase.rpc("my_institution_id");
      if (!inst) return "Your account isn't linked to an institution.";
      const { data, error } = await supabase.from("certificates").insert({
        student_id: c.studentDbId, institution_id: inst, course: c.course.trim(), certificate_type: c.type,
        issue_date: c.issueDate, expiry_date: c.expiryDate || null,
      }).select(CERT_SELECT).single();
      if (error || !data) return error?.message.includes("Expiry") ? "Expiry date must be after the issue date." : "We couldn't create this certificate. Please try again.";
      await reload();
      return mapCert(data as unknown as CertRow);
    },
    revoke: async (dbId) => {
      const { error } = await supabase.from("certificates").update({ status: "revoked" }).eq("id", dbId);
      if (error) return "We couldn't revoke this certificate.";
      await reload();
      return null;
    },
    findCertificate: (code) => certificates.find((c) => c.id.toLowerCase() === code.trim().toLowerCase()),
    refresh: reload,
  }), [hydrated, loading, user, students, certificates, activity, reload, invite]);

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
  const text = `CertiChain AI — CERTIFICATE RECORD\n\nCertificate ID: ${c.id}\nStudent: ${c.studentName} (${c.studentId})\nCourse: ${c.course}\nType: ${c.type}\nInstitution: ${c.institution}\nIssue date: ${c.issueDate}${c.expiryDate ? `\nExpiry date: ${c.expiryDate}` : ""}\nStatus: ${c.status}\n\nVerify at: ${verifyUrl(c.id)}\n\nSHA-256 fingerprinting and blockchain proof will be added in a later stage.`;
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${c.id}.txt`; a.click();
  URL.revokeObjectURL(url);
}
