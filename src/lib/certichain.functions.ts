import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const studentSchema = z.object({
  code: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().toLowerCase().email().max(320),
  course: z.string().trim().min(1).max(200),
  year: z.number().int().min(1950).max(2100),
});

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
    const origin = getRequestHeader("origin") ?? "";
    const { data: invited, error: invErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      redirectTo: `${origin}/reset-password`, data: { signup_type: "student", full_name: data.name },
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

export interface VerifyResult {
  found: boolean; status?: "ACTIVE" | "REVOKED" | "EXPIRED";
  code?: string; studentName?: string; course?: string; type?: string; institution?: string;
  issueDate?: string; expiryDate?: string | null; revokedAt?: string | null;
}

export const verifyCertificate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(3).max(40) }).parse(d))
  .handler(async ({ data }): Promise<VerifyResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: c } = await supabaseAdmin.from("certificates")
      .select("id, certificate_code, course, certificate_type, issue_date, expiry_date, status, revoked_at, students(full_name), institutions(name)")
      .eq("certificate_code", data.code.toUpperCase()).maybeSingle();
    if (!c) {
      await supabaseAdmin.from("verification_logs").insert({ verification_result: "not_found" });
      return { found: false };
    }
    const today = new Date().toISOString().slice(0, 10);
    const status = c.status === "revoked" ? "REVOKED" : c.expiry_date && c.expiry_date < today ? "EXPIRED" : "ACTIVE";
    await supabaseAdmin.from("verification_logs").insert({ certificate_id: c.id, verification_result: status.toLowerCase() });
    return {
      found: true, status, code: c.certificate_code, course: c.course, type: c.certificate_type,
      studentName: (c.students as { full_name: string } | null)?.full_name ?? "",
      institution: (c.institutions as { name: string } | null)?.name ?? "",
      issueDate: c.issue_date, expiryDate: c.expiry_date, revokedAt: c.revoked_at,
    };
  });
