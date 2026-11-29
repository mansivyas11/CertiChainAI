/**
 * Applies certificate storage permissions and narrow public verification RPCs.
 * Called from the institution dashboard setup button.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import storageAndVerificationSql from "../../drizzle/migrations/0004_storage_bucket_and_rls.sql?raw";
import verificationMigrationSql from "../../drizzle/migrations/0005_public_certificate_verification.sql?raw";

const MIGRATION_SQL = `${storageAndVerificationSql}\n${verificationMigrationSql}`;

export const applyVerifyMigration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dbPassword: z.string().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "institution_admin",
    });
    if (!isAdmin) return { ok: false as const, error: "Only institution admins can run setup." };

    // Try SUPABASE_SERVICE_ROLE_KEY first
    const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    const supabaseUrl = process.env["SUPABASE_URL"] ?? "";
    const projectRef = supabaseUrl.replace("https://", "").split(".")[0] ?? "";

    // Try via service role key (Supabase storage creates bucket)
    if (serviceKey) {
      try {
        const { createClient } = await import("@supabase/supabase-js");
        const admin = createClient(supabaseUrl, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        await admin.storage.createBucket("certificates", {
          public: false,
          fileSizeLimit: 10485760,
          allowedMimeTypes: ["application/pdf"],
        });
      } catch { /* bucket may already exist */ }
    }

    // Try direct postgres connection
    const dbPassword = data.dbPassword;
    // Try multiple Supabase pooler regions
    const poolerUrls = dbPassword && projectRef ? [
      `postgresql://postgres.${projectRef}:${dbPassword}@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`,
      `postgresql://postgres.${projectRef}:${dbPassword}@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`,
      `postgresql://postgres.${projectRef}:${dbPassword}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`,
      `postgresql://postgres.${projectRef}:${dbPassword}@aws-0-eu-west-1.pooler.supabase.com:5432/postgres`,
      // Direct connection (port 5432)
      `postgresql://postgres:${dbPassword}@db.${projectRef}.supabase.co:5432/postgres`,
    ] : [];
    const dbUrl =
      process.env["SUPABASE_DB_URL"] ??
      process.env["LOVABLE_DB_MIGRATION_URL"] ??
      null;

    if (dbUrl) {
      try {
        const { default: postgres } = await import("postgres");
        const db = postgres(dbUrl, { max: 1, ssl: "require", connect_timeout: 10 });
        await db.unsafe(MIGRATION_SQL);
        await db.end();
        return {
          ok: true as const,
          message: "Public verification and certificate storage are configured.",
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return { ok: false as const, error: `DB connection failed: ${msg}` };
      }
    }

    // Try pooler URLs with the user-provided password
    if (poolerUrls.length > 0) {
      const { default: postgres } = await import("postgres");
      const errors: string[] = [];
      for (const url of poolerUrls) {
        try {
          const db = postgres(url, { max: 1, ssl: "require", connect_timeout: 8 });
          await db.unsafe(MIGRATION_SQL);
          await db.end();
          return {
            ok: true as const,
            message: "Public verification and certificate storage are configured.",
          };
        } catch (err) {
          errors.push(err instanceof Error ? err.message.slice(0, 80) : String(err).slice(0, 80));
        }
      }
      return { ok: false as const, error: `Could not connect to database. Errors: ${errors.join(" | ")}` };
    }

    return {
      ok: false as const,
      error: "Please enter your Supabase database password to apply the migration.",
    };
  });
