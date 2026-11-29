import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assessCertificateExtraction,
  extractionFieldKeys,
  type CertificateExtraction,
  type ExistingCertificateSummary,
} from "./certificate-intelligence";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
const fileInputSchema = z.object({
  fileBase64: z
    .string()
    .min(16)
    .max(Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 8),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(ALLOWED_MIME_TYPES),
  allowFreshAccessCheck: z.boolean().default(false),
});

const extractionInputSchema = z.object({
  studentName: z.string().trim().max(200).nullable(),
  certificateId: z.string().trim().max(60).nullable(),
  institutionName: z.string().trim().max(200).nullable(),
  courseName: z.string().trim().max(200).nullable(),
  issueDate: z.string().trim().max(100).nullable(),
  certificateType: z.string().trim().max(100).nullable(),
  uncertainFields: z.array(z.enum(extractionFieldKeys)).max(extractionFieldKeys.length),
});

type AppSupabase = SupabaseClient<Database>;
type InstitutionContext = { institutionId: string; institutionName: string };
type AuthResult = { ok: true; institution: InstitutionContext } | { ok: false; message: string };

async function getInstitutionContext(supabase: AppSupabase, userId: string): Promise<AuthResult> {
  const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "institution_admin",
  });
  if (roleError || !isAdmin)
    return {
      ok: false,
      message: "Only authorized institution staff can analyze certificate documents.",
    };
  const { data: institutionId, error: institutionError } = await supabase.rpc("my_institution_id");
  if (institutionError || !institutionId)
    return { ok: false, message: "Your account is not linked to an institution." };
  const { data: institution, error } = await supabase
    .from("institutions")
    .select("name")
    .eq("id", institutionId)
    .maybeSingle();
  if (error || !institution?.name)
    return { ok: false, message: "Your institution details could not be loaded." };
  return { ok: true, institution: { institutionId, institutionName: institution.name } };
}

function decodeUpload(fileBase64: string, mimeType: (typeof ALLOWED_MIME_TYPES)[number]) {
  try {
    const binary = atob(fileBase64);
    if (!binary || binary.length > MAX_UPLOAD_BYTES) return null;
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    const starts = (values: number[]) => values.every((value, index) => bytes[index] === value);
    const valid =
      mimeType === "application/pdf"
        ? starts([0x25, 0x50, 0x44, 0x46, 0x2d])
        : mimeType === "image/jpeg"
          ? starts([0xff, 0xd8, 0xff])
          : mimeType === "image/png"
            ? starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
            : starts([0x52, 0x49, 0x46, 0x46]) &&
              String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
    return valid ? bytes : null;
  } catch {
    return null;
  }
}

async function readSavedAiBlock() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("ai_gateway_access_state")
    .select("status_code, safe_reason")
    .eq("blocked", true)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("AI access state could not be checked");
    return {
      error: true as const,
      blocked: false,
      message: "AI access status could not be checked. Try again later.",
    };
  }
  return {
    error: false as const,
    blocked: !!data,
    message: data?.safe_reason ?? "AI access was denied. Ask a workspace admin to review access.",
  };
}

async function rememberProviderDenial(reason: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from("ai_gateway_access_state").upsert(
    [
      {
        feature_key: "certificate_document_review",
        blocked: true,
        status_code: 403,
        safe_reason: reason.slice(0, 400),
        updated_at: now,
      },
      {
        feature_key: "certificate_explanation",
        blocked: true,
        status_code: 403,
        safe_reason: reason.slice(0, 400),
        updated_at: now,
      },
    ],
    { onConflict: "feature_key" },
  );
  if (error) console.error("AI access denial could not be persisted");
  return !error;
}

async function clearProviderDenial() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("ai_gateway_access_state")
    .update({
      blocked: false,
      status_code: null,
      safe_reason: null,
      updated_at: new Date().toISOString(),
    })
    .in("feature_key", ["certificate_document_review", "certificate_explanation"]);
  if (error) console.error("AI access status could not be refreshed");
}

async function getComparisonRecords(
  supabase: AppSupabase,
  institutionId: string,
  extracted: CertificateExtraction,
) {
  const code = extracted.certificateId?.trim().toUpperCase();
  const course = extracted.courseName?.trim();
  const date = extracted.issueDate?.trim();
  const requests = [
    supabase.from("students").select("full_name").eq("institution_id", institutionId).limit(5000),
    code
      ? supabase
          .from("certificates")
          .select("certificate_code, course, certificate_type, issue_date, students(full_name)")
          .eq("institution_id", institutionId)
          .eq("certificate_code", code)
          .limit(1)
      : Promise.resolve({ data: [], error: null }),
    course
      ? supabase
          .from("certificates")
          .select("certificate_code, course, certificate_type, issue_date, students(full_name)")
          .eq("institution_id", institutionId)
          .eq("course", course)
          .match(/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? { issue_date: date } : {})
          .order("created_at", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [], error: null }),
  ] as const;
  const [studentsResult, codeResult, duplicateResult] = await Promise.all(requests);
  if (studentsResult.error || codeResult.error || duplicateResult.error) return null;
  const rawRecords = [...(codeResult.data ?? []), ...(duplicateResult.data ?? [])];
  const records = new Map<string, ExistingCertificateSummary>();
  for (const row of rawRecords) {
    records.set(row.certificate_code, {
      certificateCode: row.certificate_code,
      studentName: row.students?.full_name ?? "",
      course: row.course,
      certificateType: row.certificate_type,
      issueDate: row.issue_date,
    });
  }
  return {
    students: (studentsResult.data ?? []).map((student) => student.full_name),
    records: Array.from(records.values()),
  };
}

export const analyzeCertificateDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => fileInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const authorization = await getInstitutionContext(context.supabase, context.userId);
    if (!authorization.ok) return { status: "denied" as const, message: authorization.message };

    const bytes = decodeUpload(data.fileBase64, data.mimeType);
    if (!bytes)
      return {
        status: "invalid_file" as const,
        message: "This file could not be read as the selected PDF or image type.",
      };

    const savedBlock = await readSavedAiBlock();
    if (savedBlock.error) return { status: "unavailable" as const, message: savedBlock.message };
    if (savedBlock.blocked && !data.allowFreshAccessCheck)
      return { status: "blocked" as const, message: savedBlock.message };

    const request = getRequest();
    const { extractCertificateFields } = await import("./certificate-intelligence-ai.server");
    const extracted = await extractCertificateFields(request, {
      base64: data.fileBase64,
      mimeType: data.mimeType,
      institutionName: authorization.institution.institutionName,
    });
    if (!extracted.ok) {
      if (extracted.failure.blocked) {
        const persisted = await rememberProviderDenial(extracted.failure.message);
        return {
          status: "blocked" as const,
          message: persisted
            ? extracted.failure.message
            : "AI access was denied, and its status could not be saved. Contact the project owner.",
        };
      }
      return { status: "unavailable" as const, message: extracted.failure.message };
    }

    const comparisons = await getComparisonRecords(
      context.supabase,
      authorization.institution.institutionId,
      extracted.fields,
    );
    if (!comparisons)
      return {
        status: "unavailable" as const,
        message: "The document was read, but issuer records could not be checked.",
      };
    await clearProviderDenial();
    return {
      status: "ready" as const,
      extraction: extracted.fields,
      assessment: assessCertificateExtraction(
        extracted.fields,
        authorization.institution.institutionName,
        comparisons.students,
        comparisons.records,
      ),
      institutionName: authorization.institution.institutionName,
    };
  });

export const reviewCertificateFields = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => extractionInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const authorization = await getInstitutionContext(context.supabase, context.userId);
    if (!authorization.ok) return { status: "denied" as const, message: authorization.message };
    const extracted = data as CertificateExtraction;
    const comparisons = await getComparisonRecords(
      context.supabase,
      authorization.institution.institutionId,
      extracted,
    );
    if (!comparisons)
      return {
        status: "unavailable" as const,
        message: "Issuer records could not be checked. Try again later.",
      };
    return {
      status: "ready" as const,
      assessment: assessCertificateExtraction(
        extracted,
        authorization.institution.institutionName,
        comparisons.students,
        comparisons.records,
      ),
    };
  });

const explanationInputSchema = z
  .object({
    certificateId: z.string().trim().min(3).max(40).optional(),
    uploadedSha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/i)
      .optional(),
    allowFreshAccessCheck: z.boolean().default(false),
  })
  .refine(
    (data) => data.certificateId || data.uploadedSha256,
    "A certificate ID or uploaded fingerprint is required.",
  );

export const explainPublicVerification = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => explanationInputSchema.parse(data))
  .handler(async ({ data }) => {
    const savedBlock = await readSavedAiBlock();
    if (savedBlock.error) return { status: "unavailable" as const, message: savedBlock.message };
    if (savedBlock.blocked && !data.allowFreshAccessCheck)
      return { status: "blocked" as const, message: savedBlock.message };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const lookup = supabaseAdmin
      .from("certificates")
      .select(
        "certificate_code, status, expiry_date, pdf_sha256, blockchain_status, blockchain_tx_id, blockchain_network, blockchain_sender",
      );
    const { data: certificate, error } = data.certificateId
      ? await lookup.eq("certificate_code", data.certificateId.toUpperCase()).maybeSingle()
      : await lookup.eq("pdf_sha256", data.uploadedSha256 ?? "").maybeSingle();
    if (error)
      return {
        status: "unavailable" as const,
        message: "Verification details could not be loaded.",
      };

    const today = new Date().toISOString().slice(0, 10);
    const status = certificate
      ? certificate.status === "revoked"
        ? ("REVOKED" as const)
        : certificate.expiry_date && certificate.expiry_date < today
          ? ("EXPIRED" as const)
          : ("ACTIVE" as const)
      : null;
    let blockchain = certificate?.blockchain_status ?? "UNAVAILABLE";
    if (
      certificate?.blockchain_tx_id &&
      certificate.pdf_sha256 &&
      certificate.blockchain_network === "algorand-testnet"
    ) {
      const { readOnChain } = await import("./algorand.server");
      try {
        const proof = await readOnChain(
          certificate.blockchain_tx_id,
          certificate.certificate_code,
          certificate.pdf_sha256,
          certificate.blockchain_sender,
        );
        blockchain = proof.onChain ? (proof.matches ? "CONFIRMED" : "MISMATCH") : "UNAVAILABLE";
      } catch {
        blockchain = "UNAVAILABLE";
      }
    } else if (blockchain === "NOT_CONFIGURED" || blockchain === "FAILED") {
      blockchain = "UNAVAILABLE";
    }
    const pdfComparison = !data.uploadedSha256
      ? ("not_uploaded" as const)
      : !certificate
        ? ("no_record" as const)
        : !certificate.pdf_sha256
          ? ("no_fingerprint" as const)
          : certificate.pdf_sha256.toLowerCase() === data.uploadedSha256.toLowerCase()
            ? ("match" as const)
            : ("mismatch" as const);

    const request = getRequest();
    const { explainVerificationFacts } = await import("./certificate-intelligence-ai.server");
    const explanation = await explainVerificationFacts(request, {
      found: !!certificate,
      status,
      hasStoredFingerprint: !!certificate?.pdf_sha256,
      pdfComparison,
      blockchain,
    });
    if (!explanation.ok) {
      if (explanation.failure.blocked) {
        const persisted = await rememberProviderDenial(explanation.failure.message);
        return {
          status: "blocked" as const,
          message: persisted
            ? explanation.failure.message
            : "AI access was denied, and its status could not be saved. Contact the project owner.",
        };
      }
      return { status: "unavailable" as const, message: explanation.failure.message };
    }
    await clearProviderDenial();
    return { status: "ready" as const, explanation: explanation.explanation };
  });
