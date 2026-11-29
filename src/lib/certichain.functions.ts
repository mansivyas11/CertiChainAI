import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { certificateVerificationUrl } from "./certificate-links";
import { certificatePublicStatus } from "./certificate-status";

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
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "institution_admin",
    });
    if (!isAdmin)
      return { ok: false as const, error: "You don't have permission to add students." };
    const { data: inst } = await supabase.rpc("my_institution_id");
    if (!inst) return { ok: false as const, error: "Your account isn't linked to an institution." };

    const { data: row, error } = await supabase
      .from("students")
      .insert({
        student_code: data.code,
        full_name: data.name,
        email: data.email,
        course: data.course,
        enrollment_year: data.year,
        institution_id: inst,
      })
      .select("id")
      .single();
    if (error || !row) {
      if (error?.code === "23505")
        return { ok: false as const, error: "A student with that ID or email already exists." };
      console.error(error);
      return { ok: false as const, error: "We couldn't add this student. Please try again." };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invited, error: invErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      data.email,
      {
        redirectTo: `${appOrigin()}/reset-password`,
        data: { signup_type: "student", full_name: data.name },
      },
    );
    if (invErr || !invited.user) {
      console.error(invErr);
      return {
        ok: true as const,
        warning:
          "Student saved, but the invitation email couldn't be sent (the email may already have an account).",
      };
    }
    const uid = invited.user.id;
    await supabaseAdmin
      .from("profiles")
      .upsert({ id: uid, full_name: data.name, institution_id: inst });
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: uid, role: "student" }, { onConflict: "user_id,role" });
    await supabaseAdmin.from("students").update({ profile_id: uid }).eq("id", row.id);
    return { ok: true as const, warning: null };
  });

const issueSchema = z.object({
  studentDbId: z.string().uuid(),
  course: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(100),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  grade: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional(),
});

export const issueCertificateWithPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => issueSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "institution_admin",
    });
    if (!isAdmin)
      return { ok: false as const, error: "Only institution staff can issue certificates." };
    const { data: inst } = await supabase.rpc("my_institution_id");
    if (!inst) return { ok: false as const, error: "Your account isn't linked to an institution." };
    if (data.expiryDate && data.expiryDate < data.issueDate)
      return { ok: false as const, error: "Expiry date must be after the issue date." };

    // RLS + trigger enforce: caller is admin of this institution and the student belongs to it.
    const { data: cert, error } = await supabase
      .from("certificates")
      .insert({
        student_id: data.studentDbId,
        institution_id: inst,
        course: data.course,
        certificate_type: data.type,
        issue_date: data.issueDate,
        expiry_date: data.expiryDate ?? null,
        grade: data.grade || null,
        description: data.description || null,
      })
      .select("id, certificate_code, students(full_name, student_code), institutions(name)")
      .single();
    if (error || !cert) {
      console.error("[issueCertificate] insert error code:", error?.code, "message:", error?.message, "details:", error?.details);
      return {
        ok: false as const,
        error: error?.message.includes("belong")
          ? "That student isn't part of your institution."
          : error?.message
            ? `Certificate error (${error.code}): ${error.message}`
            : "We couldn't create this certificate. Please try again.",
      };
    }

    const { renderCertificatePdf, sha256Hex } = await import("./certificate-pdf.server");
    const st = cert.students as { full_name: string; student_code: string } | null;
    const verifyUrl = certificateVerificationUrl(cert.certificate_code);
    // eslint-disable-next-line prefer-const
    let bytes: Uint8Array = new Uint8Array(0);
    try {
      bytes = await renderCertificatePdf({
        code: cert.certificate_code,
        studentName: st?.full_name ?? "",
        studentCode: st?.student_code ?? "",
        course: data.course,
        type: data.type,
        institution: (cert.institutions as { name: string } | null)?.name ?? "",
        issueDate: data.issueDate,
        expiryDate: data.expiryDate ?? null,
        grade: data.grade || null,
        description: data.description || null,
        verifyUrl,
      });
    } catch (pdfErr) {
      console.error("[issueCertificate] PDF render error:", pdfErr);
      return {
        ok: false as const,
        error: "The certificate record was created but the PDF couldn't be generated. Please contact support.",
      };
    }
    const hash = await sha256Hex(bytes);

    // Try to upload the PDF using the admin client (service role key).
    // If the service role key is not configured, attempt the user client as fallback.
    // If both fail, the certificate record is still returned (PDF can be retried later).
    const path = `${inst}/${cert.certificate_code}.pdf`;
    let pdfStored = false;

    // Attempt 1: service role (bypasses storage RLS)
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: upErr } = await supabaseAdmin.storage
        .from("certificates")
        .upload(path, bytes, { contentType: "application/pdf", upsert: false });
      if (!upErr) {
        const { error: updErr } = await supabaseAdmin
          .from("certificates")
          .update({ pdf_storage_path: path, pdf_sha256: hash })
          .eq("id", cert.id);
        if (!updErr) pdfStored = true;
        else console.error("[issueCertificate] admin fingerprint update error:", updErr);
      } else {
        console.error("[issueCertificate] admin storage upload error:", upErr);
      }
    } catch (adminErr) {
      // service role key not configured — try user client
      console.warn("[issueCertificate] admin client unavailable, trying user client:", adminErr instanceof Error ? adminErr.message : adminErr);
    }

    // Attempt 2: user's authenticated client (requires storage RLS policy)
    if (!pdfStored) {
      const { error: upErr } = await supabase.storage
        .from("certificates")
        .upload(path, bytes, { contentType: "application/pdf", upsert: false });
      if (!upErr) {
        const { error: updErr } = await supabase
          .from("certificates")
          .update({ pdf_storage_path: path, pdf_sha256: hash })
          .eq("id", cert.id);
        if (!updErr) {
          pdfStored = true;
        } else {
          // Trigger blocks authenticated user from updating fingerprint fields.
          // Try admin client for the update only.
          try {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { error: ae } = await supabaseAdmin
              .from("certificates")
              .update({ pdf_storage_path: path, pdf_sha256: hash })
              .eq("id", cert.id);
            if (!ae) pdfStored = true;
            else console.error("[issueCertificate] fallback fingerprint update error:", ae);
          } catch {
            console.error("[issueCertificate] fingerprint update blocked by trigger, no admin client");
          }
        }
      } else {
        console.error("[issueCertificate] user client storage upload error:", upErr.message);
      }
    }

    if (!pdfStored) {
      console.warn("[issueCertificate] PDF could not be stored; certificate record created without PDF.");
    }
    try {
      const { anchorCertificate } = await import("./certificate-chain.server");
      await anchorCertificate(cert.id);
    } catch {
      console.error("Certificate saved; blockchain recording unavailable");
    }
    return { ok: true as const, dbId: cert.id, code: cert.certificate_code, sha256: pdfStored ? hash : null };
  });

export const retryCertificateAnchor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dbId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "institution_admin",
    });
    if (!admin)
      return {
        ok: false as const,
        error: "Only issuing institution staff can record blockchain proofs.",
      };
    const { data: c } = await context.supabase
      .from("certificates")
      .select("institution_id")
      .eq("id", data.dbId)
      .maybeSingle();
    const { data: inst } = await context.supabase.rpc("my_institution_id");
    if (!c || c.institution_id !== inst)
      return { ok: false as const, error: "You don't have permission to record this certificate." };
    const { anchorCertificate } = await import("./certificate-chain.server");
    return anchorCertificate(data.dbId);
  });

export const getCertificateFileUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ dbId: z.string().uuid(), download: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    // Read the certificate data via the user's RLS-scoped client (proves access).
    const { data: c } = await context.supabase
      .from("certificates")
      .select(
        "certificate_code, pdf_storage_path, course, certificate_type, issue_date, expiry_date, grade, description, pdf_sha256, students(full_name, student_code), institutions(name)",
      )
      .eq("id", data.dbId)
      .maybeSingle();
    if (!c)
      return { ok: false as const, error: "You don't have permission to access this certificate." };

    // Try storage first (works if service role key is configured).
    if (c.pdf_storage_path) {
      let signedUrl: string | null = null;
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: sa } = await supabaseAdmin.storage
          .from("certificates")
          .createSignedUrl(
            c.pdf_storage_path,
            120,
            data.download ? { download: `${c.certificate_code}.pdf` } : undefined,
          );
        if (sa?.signedUrl) signedUrl = sa.signedUrl;
      } catch {
        // admin client unavailable — fall through to on-the-fly generation
      }
      if (!signedUrl) {
        const { data: su } = await context.supabase.storage
          .from("certificates")
          .createSignedUrl(
            c.pdf_storage_path,
            120,
            data.download ? { download: `${c.certificate_code}.pdf` } : undefined,
          );
        if (su?.signedUrl) signedUrl = su.signedUrl;
      }
      if (signedUrl) return { ok: true as const, url: signedUrl };
    }

    // Fallback: regenerate PDF on the fly and return as data URL.
    const { renderCertificatePdf } = await import("./certificate-pdf.server");
    const { certificateVerificationUrl } = await import("./certificate-links");
    const st = c.students as { full_name: string; student_code: string } | null;
    const inst = c.institutions as { name: string } | null;
    const bytes = await renderCertificatePdf({
      code: c.certificate_code,
      studentName: st?.full_name ?? "",
      studentCode: st?.student_code ?? "",
      course: c.course,
      type: c.certificate_type,
      institution: inst?.name ?? "",
      issueDate: c.issue_date,
      expiryDate: c.expiry_date ?? null,
      grade: c.grade ?? null,
      description: c.description ?? null,
      verifyUrl: certificateVerificationUrl(c.certificate_code),
    });
    // Convert to base64 data URL
    const b64 = Buffer.from(bytes).toString("base64");
    const dataUrl = `data:application/pdf;base64,${b64}`;
    return { ok: true as const, url: dataUrl };
  });

export interface VerifyResult {
  found: boolean;
  status?: "ACTIVE" | "REVOKED" | "EXPIRED";
  code?: string;
  studentName?: string;
  course?: string;
  type?: string;
  institution?: string;
  issueDate?: string;
  expiryDate?: string | null;
  revokedAt?: string | null;
  sha256?: string | null;
  chain?: import("./mock-data").ChainProof | undefined;
}

const publicLookupSchema = z.discriminatedUnion("found", [
  z.object({ found: z.literal(false) }),
  z.object({
    found: z.literal(true),
    id: z.string().uuid(),
    certificate_code: z.string(),
    course: z.string(),
    certificate_type: z.string(),
    issue_date: z.string(),
    expiry_date: z.string().nullable(),
    status: z.enum(["active", "revoked"]),
    revoked_at: z.string().nullable(),
    pdf_sha256: z.string().nullable(),
    blockchain_status: z.string(),
    blockchain_tx_id: z.string().nullable(),
    blockchain_network: z.string().nullable(),
    blockchain_sender: z.string().nullable(),
    blockchain_confirmed_round: z.number().nullable(),
    student_name: z.string(),
    institution_name: z.string(),
  }),
]);
type PublicRow = Extract<z.infer<typeof publicLookupSchema>, { found: true }>;

async function publicVerificationClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("Public certificate verification requires Supabase URL and publishable key.");
  }
  const { createClient } = await import("@supabase/supabase-js");
  const { createSupabaseFetch } = await import("@/integrations/supabase/client.server");
  return createClient<Database>(url, key, {
    global: { fetch: createSupabaseFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function lookupPublicCertificate(
  client: Awaited<ReturnType<typeof publicVerificationClient>>,
  lookup: { code: string; pdfHash?: string } | { hash: string },
): Promise<PublicRow | null> {
  const { data, error } =
    "code" in lookup
      ? await client.rpc("verify_certificate_public", {
          p_code: lookup.code,
          p_uploaded_hash: lookup.pdfHash ?? null,
        })
      : await client.rpc("verify_certificate_by_hash", { p_hash: lookup.hash });
  if (error) {
    console.error("[certificate verification] public lookup failed:", error.message);
    throw new Error("Certificate verification is temporarily unavailable.");
  }
  const parsed = publicLookupSchema.safeParse(data);
  if (!parsed.success) {
    console.error("[certificate verification] public lookup returned an invalid response.");
    throw new Error("Certificate verification returned an invalid response.");
  }
  return parsed.data.found ? parsed.data : null;
}

function toPublic(c: PublicRow): VerifyResult {
  return {
    found: true,
    status: certificatePublicStatus(c.status, c.expiry_date),
    code: c.certificate_code,
    course: c.course,
    type: c.certificate_type,
    studentName: c.student_name,
    institution: c.institution_name,
    issueDate: c.issue_date,
    expiryDate: c.expiry_date,
    revokedAt: c.revoked_at,
    sha256: c.pdf_sha256,
    chain: {
      status: c.blockchain_status,
      txId: c.blockchain_tx_id,
      network: c.blockchain_network,
      round: c.blockchain_confirmed_round,
    },
  };
}

async function publicResult(c: PublicRow): Promise<VerifyResult> {
  const result = toPublic(c);
  if (c.blockchain_tx_id && c.pdf_sha256 && c.blockchain_network === "algorand-testnet") {
    const { readOnChain } = await import("./algorand.server");
    const proof = await readOnChain(
      c.blockchain_tx_id,
      c.certificate_code,
      c.pdf_sha256,
      c.blockchain_sender,
    );
    result.chain = {
      status: proof.onChain ? (proof.matches ? "CONFIRMED" : "MISMATCH") : "UNAVAILABLE",
      txId: c.blockchain_tx_id,
      network: c.blockchain_network,
      round: proof.round ?? c.blockchain_confirmed_round,
    };
  }
  return result;
}

export const verifyCertificate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(3).max(40) }).parse(d))
  .handler(async ({ data }): Promise<VerifyResult> => {
    const client = await publicVerificationClient();
    const certificate = await lookupPublicCertificate(client, { code: data.code });
    return certificate ? publicResult(certificate) : { found: false };
  });

export type PdfCheck = "match" | "mismatch" | "not_found" | "unprocessable" | "no_fingerprint";
const MAX_PDF = 10 * 1024 * 1024;

export const verifyPdf = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        fileBase64: z
          .string()
          .min(10)
          .max(Math.ceil(MAX_PDF * 1.37)),
        code: z.string().trim().max(40).optional(),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
    }): Promise<{ check: PdfCheck; uploadedSha256?: string; record?: VerifyResult }> => {
      let bytes: Uint8Array;
      try {
        const bin = atob(data.fileBase64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } catch {
        return { check: "unprocessable" };
      }
      if (bytes.length === 0 || bytes.length > MAX_PDF) return { check: "unprocessable" };
      if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") return { check: "unprocessable" };

      const { sha256Hex } = await import("./certificate-pdf.server");
      const hash = await sha256Hex(bytes);

      let code = data.code?.toUpperCase() || null;
      if (!code) {
        try {
          const { PDFDocument } = await import("pdf-lib");
          const doc = await PDFDocument.load(bytes, {
            updateMetadata: false,
            ignoreEncryption: true,
          });
          const subj = doc.getSubject();
          if (subj && /^CC-\d{4}-[A-Z0-9]{6,8}$/.test(subj)) code = subj;
        } catch {
          /* unreadable metadata: fall back to hash lookup */
        }
      }

      const client = await publicVerificationClient();
      const row = await lookupPublicCertificate(client, code ? { code, pdfHash: hash } : { hash });
      if (!row) {
        return { check: "not_found", uploadedSha256: hash };
      }
      const record = await publicResult(row);
      const check: PdfCheck = !row.pdf_sha256
        ? "no_fingerprint"
        : row.pdf_sha256 === hash
          ? "match"
          : "mismatch";
      return { check, uploadedSha256: hash, record };
    },
  );
