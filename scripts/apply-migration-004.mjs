/**
 * Run this once to apply the storage bucket + RLS policies.
 *
 * Usage:
 *   SUPABASE_DB_URL="postgresql://postgres:[password]@db.tbojmmvqwjbyspjvanmb.supabase.co:5432/postgres" node scripts/apply-migration-004.mjs
 *
 * Get the password from: Supabase Dashboard → Project Settings → Database → Database password
 */
import postgres from "postgres";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { join, dirname } from "path";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL is not set.");
  console.error('Set it to: postgresql://postgres:[password]@db.tbojmmvqwjbyspjvanmb.supabase.co:5432/postgres');
  process.exit(1);
}

const sql = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../drizzle/migrations/0004_storage_bucket_and_rls.sql"),
  "utf8"
);

const db = postgres(url, { max: 1, ssl: "require" });
try {
  await db.unsafe(sql);
  console.log("✅ Migration 0004 applied successfully.");
} catch (err) {
  console.error("❌ Migration failed:", err.message);
} finally {
  await db.end();
}
