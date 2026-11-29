-- ============================================================
-- Migration 0004: Storage bucket + RLS + relaxed trigger
-- Run this in the Supabase SQL Editor:
--   https://supabase.com/dashboard/project/tbojmmvqwjbyspjvanmb/sql/new
-- ============================================================

-- 1. Create the certificates storage bucket (private, PDF only, 10 MB max)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'certificates',
  'certificates',
  false,
  10485760,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- 2. Drop any old policies to ensure clean state
DROP POLICY IF EXISTS "admins upload cert pdfs" ON storage.objects;
DROP POLICY IF EXISTS "members read cert pdfs"  ON storage.objects;
DROP POLICY IF EXISTS "admins delete cert pdfs" ON storage.objects;

-- 3. Institution admins may upload PDFs for their own institution folder
CREATE POLICY "admins upload cert pdfs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'certificates'
    AND public.is_institution_admin_of((storage.foldername(name))[1]::uuid)
  );

-- 4. Institution admins may read back their institution's PDFs
CREATE POLICY "members read cert pdfs"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'certificates'
    AND public.is_institution_admin_of((storage.foldername(name))[1]::uuid)
  );

-- 5. Update the trigger so an authenticated admin can stamp the PDF fingerprint
--    on a certificate they just issued (pdf_storage_path / pdf_sha256 are NULL at that point).
CREATE OR REPLACE FUNCTION public.certificates_guard()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
declare
  trusted  boolean := coalesce(auth.role(), '') = 'service_role';
  is_admin boolean := public.has_role(auth.uid(), 'institution_admin')
                      AND public.my_institution_id() = old.institution_id;
begin
  if tg_op = 'INSERT' then
    if not exists (
      select 1 from public.students s
      where s.id = new.student_id and s.institution_id = new.institution_id
    ) then
      raise exception 'Student does not belong to this institution';
    end if;
    if new.expiry_date is not null and new.expiry_date < new.issue_date then
      raise exception 'Expiry date must be after the issue date';
    end if;
    new.status            := 'active';
    new.revoked_at        := null;
    new.certificate_code  := public.gen_certificate_code();
    new.hash_algorithm    := 'SHA-256';
    if not trusted then
      new.pdf_storage_path         := null;
      new.pdf_sha256               := null;
      new.blockchain_network       := null;
      new.blockchain_tx_id         := null;
      new.blockchain_sender        := null;
      new.blockchain_confirmed_round := null;
      new.blockchain_status        := 'NOT_CONFIGURED';
      new.blockchain_anchored_at   := null;
      new.blockchain_error         := null;
      new.issued_by                := auth.uid();
    end if;
  else
    -- Immutability guards
    if old.status = 'revoked' and new.status <> 'revoked' then
      raise exception 'Revoked certificates cannot be reactivated';
    end if;
    if  new.certificate_code  <> old.certificate_code
     or new.student_id        <> old.student_id
     or new.institution_id    <> old.institution_id
    then
      raise exception 'Certificate identity fields cannot be changed';
    end if;
    if old.pdf_sha256 is not null
       and (   new.pdf_sha256        is distinct from old.pdf_sha256
            or new.pdf_storage_path  is distinct from old.pdf_storage_path)
    then
      raise exception 'Certificate fingerprint cannot be changed';
    end if;
    if old.blockchain_status = 'CONFIRMED'
       and (   new.blockchain_tx_id  is distinct from old.blockchain_tx_id
            or new.blockchain_status is distinct from old.blockchain_status)
    then
      raise exception 'Confirmed blockchain proof cannot be changed';
    end if;

    if not trusted then
      -- Case A: revoke only (admin)
      if  new.status = 'revoked' and old.status <> 'revoked'
          and is_admin
          and new.pdf_storage_path           IS NOT DISTINCT FROM old.pdf_storage_path
          and new.pdf_sha256                 IS NOT DISTINCT FROM old.pdf_sha256
          and new.issued_by                  IS NOT DISTINCT FROM old.issued_by
          and new.hash_algorithm             IS NOT DISTINCT FROM old.hash_algorithm
          and new.blockchain_tx_id           IS NOT DISTINCT FROM old.blockchain_tx_id
          and new.blockchain_network         IS NOT DISTINCT FROM old.blockchain_network
          and new.blockchain_sender          IS NOT DISTINCT FROM old.blockchain_sender
          and new.blockchain_confirmed_round IS NOT DISTINCT FROM old.blockchain_confirmed_round
          and new.blockchain_status          IS NOT DISTINCT FROM old.blockchain_status
          and new.blockchain_anchored_at     IS NOT DISTINCT FROM old.blockchain_anchored_at
          and new.blockchain_error           IS NOT DISTINCT FROM old.blockchain_error
          and new.course           = old.course
          and new.certificate_type = old.certificate_type
          and new.issue_date       = old.issue_date
          and new.expiry_date      IS NOT DISTINCT FROM old.expiry_date
          and new.grade            IS NOT DISTINCT FROM old.grade
          and new.description      IS NOT DISTINCT FROM old.description
      then
        null; -- allowed: revoke only

      -- Case B: first-time PDF stamp (admin, pdf fields were null)
      elsif is_admin
            and old.pdf_storage_path is null and old.pdf_sha256 is null
            and new.pdf_storage_path is not null and new.pdf_sha256 is not null
            and new.status                     IS NOT DISTINCT FROM old.status
            and new.issued_by                  IS NOT DISTINCT FROM old.issued_by
            and new.hash_algorithm             IS NOT DISTINCT FROM old.hash_algorithm
            and new.blockchain_tx_id           IS NOT DISTINCT FROM old.blockchain_tx_id
            and new.blockchain_network         IS NOT DISTINCT FROM old.blockchain_network
            and new.blockchain_sender          IS NOT DISTINCT FROM old.blockchain_sender
            and new.blockchain_confirmed_round IS NOT DISTINCT FROM old.blockchain_confirmed_round
            and new.blockchain_status          IS NOT DISTINCT FROM old.blockchain_status
            and new.blockchain_anchored_at     IS NOT DISTINCT FROM old.blockchain_anchored_at
            and new.blockchain_error           IS NOT DISTINCT FROM old.blockchain_error
            and new.course           = old.course
            and new.certificate_type = old.certificate_type
            and new.issue_date       = old.issue_date
            and new.expiry_date      IS NOT DISTINCT FROM old.expiry_date
            and new.grade            IS NOT DISTINCT FROM old.grade
            and new.description      IS NOT DISTINCT FROM old.description
      then
        null; -- allowed: first-time PDF stamp

      else
        raise exception 'Only the certificate status can be changed';
      end if;
    end if;

    if new.status = 'revoked' and old.status <> 'revoked' then
      new.revoked_at := now();
    end if;
  end if;
  return new;
end $function$;

-- 6. Also update the RLS UPDATE policy on certificates so admins can write the PDF fields
DROP POLICY IF EXISTS "admins update certificates" ON public.certificates;
CREATE POLICY "admins update certificates" ON public.certificates FOR UPDATE TO authenticated
  USING (public.is_institution_admin_of(institution_id))
  WITH CHECK (public.is_institution_admin_of(institution_id));

-- ============================================================
-- Public certificate lookup RPC (no auth required)
-- Allows the verify page to work without a service role key.
-- Returns safe public fields only. Logs the verification.
-- ============================================================
DROP FUNCTION IF EXISTS public.verify_certificate_public(text);
CREATE OR REPLACE FUNCTION public.verify_certificate_public(
  p_code text,
  p_uploaded_hash text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
  result jsonb;
BEGIN
  SELECT
    c.id, c.certificate_code, c.course, c.certificate_type,
    c.issue_date, c.expiry_date, c.status, c.revoked_at,
    c.pdf_sha256, c.blockchain_status, c.blockchain_tx_id,
    c.blockchain_network, c.blockchain_sender, c.blockchain_confirmed_round,
    s.full_name AS student_name,
    i.name     AS institution_name
  INTO rec
  FROM public.certificates c
  JOIN public.students    s ON s.id = c.student_id
  JOIN public.institutions i ON i.id = c.institution_id
  WHERE c.certificate_code = upper(trim(p_code));

  IF NOT FOUND THEN
    INSERT INTO public.verification_logs (verification_result) VALUES ('not_found');
    RETURN jsonb_build_object('found', false);
  END IF;

  result := jsonb_build_object(
    'found',              true,
    'id',                 rec.id,
    'certificate_code',   rec.certificate_code,
    'course',             rec.course,
    'certificate_type',   rec.certificate_type,
    'issue_date',         rec.issue_date,
    'expiry_date',        rec.expiry_date,
    'status',             rec.status,
    'revoked_at',         rec.revoked_at,
    'pdf_sha256',         rec.pdf_sha256,
    'blockchain_status',  rec.blockchain_status,
    'blockchain_tx_id',   rec.blockchain_tx_id,
    'blockchain_network', rec.blockchain_network,
    'blockchain_sender',  rec.blockchain_sender,
    'blockchain_confirmed_round', rec.blockchain_confirmed_round,
    'student_name',       rec.student_name,
    'institution_name',   rec.institution_name
  );

  INSERT INTO public.verification_logs (certificate_id, verification_result)
  VALUES (rec.id,
    CASE
      WHEN p_uploaded_hash IS NOT NULL THEN
        'pdf_' ||
        CASE
          WHEN rec.pdf_sha256 IS NULL THEN 'no_fingerprint'
          WHEN rec.pdf_sha256 = lower(trim(p_uploaded_hash)) THEN 'match'
          ELSE 'mismatch'
        END || '_' ||
        CASE
          WHEN rec.status = 'revoked' THEN 'revoked'
          WHEN rec.expiry_date IS NOT NULL AND rec.expiry_date < current_date THEN 'expired'
          ELSE 'active'
        END
      WHEN rec.status = 'revoked' THEN 'revoked'
      WHEN rec.expiry_date IS NOT NULL AND rec.expiry_date < current_date THEN 'expired'
      ELSE 'active'
    END
  );

  RETURN result;
END;
$$;

-- Allow anon + authenticated to call this function
REVOKE ALL ON FUNCTION public.verify_certificate_public(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_certificate_public(text, text) TO anon, authenticated;

-- Public lookup by SHA-256 hash (for PDF upload verification)
CREATE OR REPLACE FUNCTION public.verify_certificate_by_hash(p_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
BEGIN
  SELECT
    c.id, c.certificate_code, c.course, c.certificate_type,
    c.issue_date, c.expiry_date, c.status, c.revoked_at,
    c.pdf_sha256, c.blockchain_status, c.blockchain_tx_id,
    c.blockchain_network, c.blockchain_sender, c.blockchain_confirmed_round,
    s.full_name AS student_name,
    i.name     AS institution_name
  INTO rec
  FROM public.certificates c
  JOIN public.students    s ON s.id = c.student_id
  JOIN public.institutions i ON i.id = c.institution_id
  WHERE c.pdf_sha256 = p_hash;

  IF NOT FOUND THEN RETURN jsonb_build_object('found', false); END IF;

  INSERT INTO public.verification_logs (certificate_id, verification_result)
  VALUES (
    rec.id,
    'pdf_match_' ||
    CASE
      WHEN rec.status = 'revoked' THEN 'revoked'
      WHEN rec.expiry_date IS NOT NULL AND rec.expiry_date < current_date THEN 'expired'
      ELSE 'active'
    END
  );

  RETURN jsonb_build_object(
    'found',              true,
    'id',                 rec.id,
    'certificate_code',   rec.certificate_code,
    'course',             rec.course,
    'certificate_type',   rec.certificate_type,
    'issue_date',         rec.issue_date,
    'expiry_date',        rec.expiry_date,
    'status',             rec.status,
    'revoked_at',         rec.revoked_at,
    'pdf_sha256',         rec.pdf_sha256,
    'blockchain_status',  rec.blockchain_status,
    'blockchain_tx_id',   rec.blockchain_tx_id,
    'blockchain_network', rec.blockchain_network,
    'blockchain_sender',  rec.blockchain_sender,
    'blockchain_confirmed_round', rec.blockchain_confirmed_round,
    'student_name',       rec.student_name,
    'institution_name',   rec.institution_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_certificate_by_hash(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_certificate_by_hash(text) TO anon, authenticated;

-- Remove legacy anon table reads and log writes from earlier setup attempts.
DROP POLICY IF EXISTS "public read certificates" ON public.certificates;
DROP POLICY IF EXISTS "public read certificates by code" ON public.certificates;
DROP POLICY IF EXISTS "public read students for verify" ON public.students;
DROP POLICY IF EXISTS "public read student name for verification" ON public.students;
DROP POLICY IF EXISTS "public read institutions for verify" ON public.institutions;
DROP POLICY IF EXISTS "public read institution name for verification" ON public.institutions;
DROP POLICY IF EXISTS "public insert verification logs" ON public.verification_logs;
DROP POLICY IF EXISTS "public log verifications" ON public.verification_logs;

REVOKE SELECT ON public.certificates, public.students, public.institutions FROM anon;
REVOKE INSERT ON public.verification_logs FROM anon;
