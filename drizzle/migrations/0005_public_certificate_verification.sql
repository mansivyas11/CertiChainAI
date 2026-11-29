-- Public verification is exposed through narrow SECURITY DEFINER lookups.
-- Do not grant anon direct access to certificate, student, or institution tables.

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
BEGIN
  SELECT
    c.id, c.certificate_code, c.course, c.certificate_type,
    c.issue_date, c.expiry_date, c.status, c.revoked_at,
    c.pdf_sha256, c.blockchain_status, c.blockchain_tx_id,
    c.blockchain_network, c.blockchain_sender, c.blockchain_confirmed_round,
    s.full_name AS student_name,
    i.name AS institution_name
  INTO rec
  FROM public.certificates c
  JOIN public.students s ON s.id = c.student_id
  JOIN public.institutions i ON i.id = c.institution_id
  WHERE c.certificate_code = upper(trim(p_code));

  IF NOT FOUND THEN
    INSERT INTO public.verification_logs (verification_result) VALUES ('not_found');
    RETURN jsonb_build_object('found', false);
  END IF;

  INSERT INTO public.verification_logs (certificate_id, verification_result)
  VALUES (
    rec.id,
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

  RETURN jsonb_build_object(
    'found', true,
    'id', rec.id,
    'certificate_code', rec.certificate_code,
    'course', rec.course,
    'certificate_type', rec.certificate_type,
    'issue_date', rec.issue_date,
    'expiry_date', rec.expiry_date,
    'status', rec.status,
    'revoked_at', rec.revoked_at,
    'pdf_sha256', rec.pdf_sha256,
    'blockchain_status', rec.blockchain_status,
    'blockchain_tx_id', rec.blockchain_tx_id,
    'blockchain_network', rec.blockchain_network,
    'blockchain_sender', rec.blockchain_sender,
    'blockchain_confirmed_round', rec.blockchain_confirmed_round,
    'student_name', rec.student_name,
    'institution_name', rec.institution_name
  );
END;
$$;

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
    i.name AS institution_name
  INTO rec
  FROM public.certificates c
  JOIN public.students s ON s.id = c.student_id
  JOIN public.institutions i ON i.id = c.institution_id
  WHERE c.pdf_sha256 = lower(trim(p_hash));

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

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
    'found', true,
    'id', rec.id,
    'certificate_code', rec.certificate_code,
    'course', rec.course,
    'certificate_type', rec.certificate_type,
    'issue_date', rec.issue_date,
    'expiry_date', rec.expiry_date,
    'status', rec.status,
    'revoked_at', rec.revoked_at,
    'pdf_sha256', rec.pdf_sha256,
    'blockchain_status', rec.blockchain_status,
    'blockchain_tx_id', rec.blockchain_tx_id,
    'blockchain_network', rec.blockchain_network,
    'blockchain_sender', rec.blockchain_sender,
    'blockchain_confirmed_round', rec.blockchain_confirmed_round,
    'student_name', rec.student_name,
    'institution_name', rec.institution_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_certificate_public(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verify_certificate_by_hash(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_certificate_public(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_certificate_by_hash(text) TO anon, authenticated;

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
