import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { certificateVerificationUrl } from "./certificate-links";

const studentSchema = z.object({
  code: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().toLowerCase().email().max(320),
  course: z.string().trim().min(1).max(200),
  year: z.number().int().min(1950).max(2100),
});

function appOrigin() {
  const o = getRequestHeader("origin");
  if (o) return o;
  const host = getRequestHeader("x-forwarded-host") ?? getRequestHeader("host");
  return host ? `https://${host}` : "";
}

export const inviteStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => studentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "institution_admin" });
    if (!isAdmin) return { ok: false as const, error: "You don't have permission to add students." };
    const { data: inst } = await supabase.rpc("my_institution_id");
    if (!inst) return { ok: false as const, error: "Your account isn't linked to an institution." };

    const { data: row, error } = await supabase.from("students").insert({
      student_code: data.code, full_name: data.name, email: data.email, course: data.course,
      enrollment_year: data.year, institution_id: inst,
    }).select("id").single();
    if (error || !row) {
      if (error?.code === "23505") return { ok: false as const, error: "A student with that ID or email already exists." };
      console.error(error);
      return { ok: false as const, error: "We couldn't add this student. Please try again." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invited, error: invErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      redirectTo: `${appOrigin()}/reset-password`, data: { signup_type: "student", full_name: data.name },
    });
    if (invErr || !invited.user) {
      console.error(invErr);
      return { ok: true as const, warning: "Student saved, but the invitation email couldn't be sent (the email may already have an account)." };
    }
    const uid = invited.user.id;
    await supabaseAdmin.from("profiles").upsert({ id: uid, full_name: data.name, institution_id: inst });
    await supabaseAdmin.from("user_roles").upsert({ user_id: uid, role: "student" }, { onConflict: "user_id,role" });
    await supabaseAdmin.from("students").update({ profile_id: uid }).eq("id", row.id);
    return { ok: true as const, warning: null };
  });

const issueSchema = z.object({
  studentDbId: z.string().uuid(),
  course: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(100),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  grade: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional(),
});

export const issueCertificateWithPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => issueSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "institution_admin" });
    if (!isAdmin) return { ok: false as const, error: "Only institution staff can issue certificates." };
    const { data: inst } = await supabase.rpc("my_institution_id");
    if (!inst) return { ok: false as const, error: "Your account isn't linked to an institution." };
    if (data.expiryDate && data.expiryDate < data.issueDate) return { ok: false as const, error: "Expiry date must be after the issue date." };

    // RLS + trigger enforce: caller is admin of this institution and the student belongs to it.
    const { data: cert, error } = await supabase.from("certificates").insert({
      student_id: data.studentDbId, institution_id: inst, course: data.course, certificate_type: data.type,
      issue_date: data.issueDate, expiry_date: data.expiryDate ?? null, grade: data.grade || null, description: data.description || null,
    }).select("id, certificate_code, students(full_name, student_code), institutions(name)").single();
    if (error || !cert) {
      console.error(error);
      return { ok: false as const, error: error?.message.includes("belong") ? "That student isn't part of your institution." : "We couldn't create this certificate. Please try again." };
    }

    const { renderCertificatePdf, sha256Hex } = await import("./certificate-pdf.server");
    const st = cert.students as { full_name: string; student_code: string } | null;
    const verifyUrl = certificateVerificationUrl(cert.certificate_code);
    const bytes = await renderCertificatePdf({
      code: cert.certificate_code, studentName: st?.full_name ?? "", studentCode: st?.student_code ?? "",
      course: data.course, type: data.type, institution: (cert.institutions as { name: string } | null)?.name ?? "",
      issueDate: data.issueDate, expiryDate: data.expiryDate ?? null, grade: data.grade || null, description: data.description || null, verifyUrl,
    });
    const hash = await sha256Hex(bytes);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${inst}/${cert.certificate_code}.pdf`;
    const { error: upErr } = await supabaseAdmin.storage.from("certificates").upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (upErr) {
      console.error(upErr);
      return { ok: false as const, error: "The certificate record was created, but its PDF couldn't be stored. Please contact support." };
    }
    const { error: updErr } = await supabaseAdmin.from("certificates").update({ pdf_storage_path: path, pdf_sha256: hash }).eq("id", cert.id);
    if (updErr) { console.error(updErr); return { ok: false as const, error: "We couldn't save the certificate fingerprint." }; }
    try {
      const { anchorCertificate } = await import("./certificate-chain.server");
      await anchorCertificate(cert.id);
    } catch { console.error("Certificate saved; blockchain recording unavailable"); }
    return { ok: true as const, dbId: cert.id, code: cert.certificate_code, sha256: hash };
  });

export const retryCertificateAnchor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dbId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "institution_admin" });
    if (!admin) return { ok: false as const, error: "Only issuing institution staff can record blockchain proofs." };
    const { data: c } = await context.supabase.from("certificates").select("institution_id").eq("id", data.dbId).maybeSingle();
    const { data: inst } = await context.supabase.rpc("my_institution_id");
    if (!c || c.institution_id !== inst) return { ok: false as const, error: "You don't have permission to record this certificate." };
    const { anchorCertificate } = await import("./certificate-chain.server");
    return anchorCertificate(data.dbId);
  });

export const getCertificateFileUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dbId: z.string().uuid(), download: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    // Reading through the user's RLS-scoped client proves they may access this certificate.
    const { data: c } = await context.supabase.from("certificates").select("certificate_code, pdf_storage_path").eq("id", data.dbId).maybeSingle();
    if (!c) return { ok: false as const, error: "You don't have permission to access this certificate." };
    if (!c.pdf_storage_path) return { ok: false as const, error: "No PDF has been generated for this certificate." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s, error } = await supabaseAdmin.storage.from("certificates")
      .createSignedUrl(c.pdf_storage_path, 120, data.download ? { download: `${c.certificate_code}.pdf` } : undefined);
    if (error || !s) return { ok: false as const, error: "We couldn't prepare the download. Please try again." };
    return { ok: true as const, url: s.signedUrl };
  });

export interface VerifyResult {
  found: boolean; status?: "ACTIVE" | "REVOKED" | "EXPIRED";
  code?: string; studentName?: string; course?: string; type?: string; institution?: string;
  issueDate?: string; expiryDate?: string | null; revokedAt?: string | null; sha256?: string | null; chain?: import("./mock-data").ChainProof | undefined;
}

const CERT_PUBLIC = "id, certificate_code, course, certificate_type, issue_date, expiry_date, status, revoked_at, pdf_sha256, blockchain_status, blockchain_tx_id, blockchain_network, blockchain_sender, blockchain_confirmed_round, students(full_name), institutions(name)";
type PublicRow = {
  id: string; certificate_code: string; course: string; certificate_type: string; issue_date: string; expiry_date: string | null;
  status: string; revoked_at: string | null; pdf_sha256: string | null; students: { full_name: string } | null; institutions: { name: string } | null;
  blockchain_status: string; blockchain_tx_id: string | null; blockchain_network: string | null; blockchain_sender: string | null; blockchain_confirmed_round: number | null;
};
function toPublic(c: PublicRow): VerifyResult {
  const today = new Date().toISOString().slice(0, 10);
  const status = c.status === "revoked" ? "REVOKED" : c.expiry_date && c.expiry_date < today ? "EXPIRED" : "ACTIVE";
  return {
    found: true, status, code: c.certificate_code, course: c.course, type: c.certificate_type,
    studentName: c.students?.full_name ?? "", institution: c.institutions?.name ?? "",
    issueDate: c.issue_date, expiryDate: c.expiry_date, revokedAt: c.revoked_at, sha256: c.pdf_sha256,
    chain: { status: c.blockchain_status, txId: c.blockchain_tx_id, network: c.blockchain_network, round: c.blockchain_confirmed_round },
  };
}

async function publicResult(c: PublicRow): Promise<VerifyResult> {
  const result = toPublic(c);
  if (c.blockchain_tx_id && c.pdf_sha256 && c.blockchain_network === "algorand-testnet") {
    const { readOnChain } = await import("./algorand.server");
    const proof = await readOnChain(c.blockchain_tx_id, c.certificate_code, c.pdf_sha256, c.blockchain_sender);
    result.chain = { status: proof.onChain ? (proof.matches ? "CONFIRMED" : "MISMATCH") : "UNAVAILABLE", txId: c.blockchain_tx_id, network: c.blockchain_network, round: proof.round ?? c.blockchain_confirmed_round };
  }
  return result;
}

export const verifyCertificate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(3).max(40) }).parse(d))
  .handler(async ({ data }): Promise<VerifyResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: c } = await supabaseAdmin.from("certificates").select(CERT_PUBLIC).eq("certificate_code", data.code.toUpperCase()).maybeSingle();
    if (!c) {
      await supabaseAdmin.from("verification_logs").insert({ verification_result: "not_found" });
      return { found: false };
    }
    const r = await publicResult(c as unknown as PublicRow);
    await supabaseAdmin.from("verification_logs").insert({ certificate_id: c.id, verification_result: (r.status ?? "ACTIVE").toLowerCase() });
    return r;
  });

export type PdfCheck = "match" | "mismatch" | "not_found" | "unprocessable" | "no_fingerprint";
const MAX_PDF = 10 * 1024 * 1024;

export const verifyPdf = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    fileBase64: z.string().min(10).max(Math.ceil(MAX_PDF * 1.37)),
    code: z.string().trim().max(40).optional(),
  }).parse(d))
  .handler(async ({ data }): Promise<{ check: PdfCheck; uploadedSha256?: string; record?: VerifyResult }> => {
    let bytes: Uint8Array;
    try { const bin = atob(data.fileBase64); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); } catch { return { check: "unprocessable" }; }
    if (bytes.length === 0 || bytes.length > MAX_PDF) return { check: "unprocessable" };
    if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") return { check: "unprocessable" };

    const { sha256Hex } = await import("./certificate-pdf.server");
    const hash = await sha256Hex(bytes);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let code = data.code?.toUpperCase() || null;
    if (!code) {
      try {
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
        const subj = doc.getSubject();
        if (subj && /^CC-\d{4}-[A-Z0-9]{6,8}$/.test(subj)) code = subj;
      } catch { /* unreadable metadata: fall back to hash lookup */ }
    }

    const q = supabaseAdmin.from("certificates").select(CERT_PUBLIC);
    const { data: c } = code ? await q.eq("certificate_code", code).maybeSingle() : await q.eq("pdf_sha256", hash).maybeSingle();
    if (!c) {
      await supabaseAdmin.from("verification_logs").insert({ verification_result: "pdf_not_found" });
      return { check: "not_found", uploadedSha256: hash };
    }
    const row = c as unknown as PublicRow;
    const record = await publicResult(row);
    const check: PdfCheck = !row.pdf_sha256 ? "no_fingerprint" : row.pdf_sha256 === hash ? "match" : "mismatch";
    await supabaseAdmin.from("verification_logs").insert({ certificate_id: row.id, verification_result: `pdf_${check}_${(record.status ?? "ACTIVE").toLowerCase()}` });
    return { check, uploadedSha256: hash, record };
  });
