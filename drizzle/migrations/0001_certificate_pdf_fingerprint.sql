alter table public.certificates
  add column if not exists pdf_storage_path text,
  add column if not exists pdf_sha256 text check (pdf_sha256 is null or pdf_sha256 ~ '^[0-9a-f]{64}$'),
  add column if not exists hash_algorithm text not null default 'SHA-256',
  add column if not exists issued_by uuid,
  add column if not exists grade text check (grade is null or char_length(grade) <= 100),
  add column if not exists description text check (description is null or char_length(description) <= 500),
  add column if not exists blockchain_network text,
  add column if not exists blockchain_tx_id text;
create index if not exists certificates_pdf_sha256_idx on public.certificates (pdf_sha256);

create or replace function public.certificates_guard() returns trigger language plpgsql set search_path = public as $$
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
    if not trusted and (new.pdf_sha256 is distinct from old.pdf_sha256 or new.pdf_storage_path is distinct from old.pdf_storage_path
        or new.issued_by is distinct from old.issued_by or new.hash_algorithm is distinct from old.hash_algorithm
        or new.blockchain_tx_id is distinct from old.blockchain_tx_id or new.blockchain_network is distinct from old.blockchain_network
        or new.course <> old.course or new.certificate_type <> old.certificate_type or new.issue_date <> old.issue_date
        or new.expiry_date is distinct from old.expiry_date or new.grade is distinct from old.grade or new.description is distinct from old.description) then
      raise exception 'Only the certificate status can be changed';
    end if;
    if new.status = 'revoked' and old.status <> 'revoked' then new.revoked_at := now(); end if;
  end if;
  return new;
end $$;