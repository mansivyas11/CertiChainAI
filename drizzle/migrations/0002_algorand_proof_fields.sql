alter table public.certificates
  add column if not exists blockchain_sender text,
  add column if not exists blockchain_confirmed_round bigint,
  add column if not exists blockchain_status text not null default 'NOT_CONFIGURED',
  add column if not exists blockchain_anchored_at timestamptz,
  add column if not exists blockchain_error text;

CREATE OR REPLACE FUNCTION public.certificates_guard()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
declare trusted boolean := coalesce(auth.role(), '') = 'service_role';
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.students s where s.id = new.student_id and s.institution_id = new.institution_id) then
      raise exception 'Student does not belong to this institution';
    end if;
    if new.expiry_date is not null and new.expiry_date < new.issue_date then
      raise exception 'Expiry date must be after the issue date';
    end if;
    new.status := 'active'; new.revoked_at := null;
    new.certificate_code := public.gen_certificate_code();
    new.hash_algorithm := 'SHA-256';
    if not trusted then
      new.pdf_storage_path := null; new.pdf_sha256 := null;
      new.blockchain_network := null; new.blockchain_tx_id := null;
      new.blockchain_sender := null; new.blockchain_confirmed_round := null;
      new.blockchain_status := 'NOT_CONFIGURED'; new.blockchain_anchored_at := null; new.blockchain_error := null;
      new.issued_by := auth.uid();
    end if;
  else
    if old.status = 'revoked' and new.status <> 'revoked' then
      raise exception 'Revoked certificates cannot be reactivated';
    end if;
    if new.certificate_code <> old.certificate_code or new.student_id <> old.student_id or new.institution_id <> old.institution_id then
      raise exception 'Certificate identity fields cannot be changed';
    end if;
    if old.pdf_sha256 is not null and (new.pdf_sha256 is distinct from old.pdf_sha256 or new.pdf_storage_path is distinct from old.pdf_storage_path) then
      raise exception 'Certificate fingerprint cannot be changed';
    end if;
    if old.blockchain_status = 'CONFIRMED' and (new.blockchain_tx_id is distinct from old.blockchain_tx_id or new.blockchain_status is distinct from old.blockchain_status) then
      raise exception 'Confirmed blockchain proof cannot be changed';
    end if;
    if not trusted and (new.pdf_sha256 is distinct from old.pdf_sha256 or new.pdf_storage_path is distinct from old.pdf_storage_path
        or new.issued_by is distinct from old.issued_by or new.hash_algorithm is distinct from old.hash_algorithm
        or new.blockchain_tx_id is distinct from old.blockchain_tx_id or new.blockchain_network is distinct from old.blockchain_network
        or new.blockchain_sender is distinct from old.blockchain_sender or new.blockchain_confirmed_round is distinct from old.blockchain_confirmed_round
        or new.blockchain_status is distinct from old.blockchain_status or new.blockchain_anchored_at is distinct from old.blockchain_anchored_at
        or new.blockchain_error is distinct from old.blockchain_error
        or new.course <> old.course or new.certificate_type <> old.certificate_type or new.issue_date <> old.issue_date
        or new.expiry_date is distinct from old.expiry_date or new.grade is distinct from old.grade or new.description is distinct from old.description) then
      raise exception 'Only the certificate status can be changed';
    end if;
    if new.status = 'revoked' and old.status <> 'revoked' then new.revoked_at := now(); end if;
  end if;
  return new;
end $function$;