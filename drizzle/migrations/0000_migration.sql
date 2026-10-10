create type public.app_role as enum ('institution_admin', 'student');
create type public.cert_status as enum ('active', 'revoked');

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 200),
  institution_code text not null unique check (char_length(institution_code) between 2 and 60),
  official_email text not null,
  created_at timestamptz not null default now()
);
grant select on public.institutions to authenticated;
grant all on public.institutions to service_role;
alter table public.institutions enable row level security;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  institution_id uuid references public.institutions(id) on delete set null,
  created_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  student_code text not null check (char_length(student_code) between 1 and 60),
  full_name text not null check (char_length(full_name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320),
  course text not null check (char_length(course) between 1 and 200),
  enrollment_year int not null check (enrollment_year between 1950 and 2100),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (institution_id, student_code),
  unique (institution_id, email)
);
create index on public.students (profile_id);
grant select, insert, update on public.students to authenticated;
grant all on public.students to service_role;
alter table public.students enable row level security;

create or replace function public.gen_certificate_code() returns text language sql volatile set search_path = public as $$
  select 'CC-' || to_char(now(), 'YYYY') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 8))
$$;

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text not null unique default public.gen_certificate_code(),
  student_id uuid not null references public.students(id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  course text not null check (char_length(course) between 1 and 200),
  certificate_type text not null check (char_length(certificate_type) between 1 and 100),
  issue_date date not null,
  expiry_date date,
  status public.cert_status not null default 'active',
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index on public.certificates (institution_id);
create index on public.certificates (student_id);
grant select, insert, update on public.certificates to authenticated;
grant all on public.certificates to service_role;
alter table public.certificates enable row level security;

create table public.verification_logs (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid references public.certificates(id) on delete set null,
  verification_result text not null,
  created_at timestamptz not null default now()
);
grant all on public.verification_logs to service_role;
alter table public.verification_logs enable row level security;

-- helpers
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.my_institution_id()
returns uuid language sql stable security definer set search_path = public as $$
  select institution_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_institution_admin_of(_inst uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(), 'institution_admin') and _inst is not null and _inst = public.my_institution_id()
$$;

create or replace function public.is_my_student(_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students where id = _student and profile_id = auth.uid())
$$;

-- policies
create policy "members read own institution" on public.institutions for select to authenticated
  using (id = public.my_institution_id());
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create policy "admins read institution students" on public.students for select to authenticated
  using (public.is_institution_admin_of(institution_id) or profile_id = auth.uid());
create policy "admins add students" on public.students for insert to authenticated
  with check (public.is_institution_admin_of(institution_id) and profile_id is null);
create policy "admins update students" on public.students for update to authenticated
  using (public.is_institution_admin_of(institution_id)) with check (public.is_institution_admin_of(institution_id));

create policy "read certificates" on public.certificates for select to authenticated
  using (public.is_institution_admin_of(institution_id) or public.is_my_student(student_id));
create policy "admins issue certificates" on public.certificates for insert to authenticated
  with check (public.is_institution_admin_of(institution_id));
create policy "admins update certificates" on public.certificates for update to authenticated
  using (public.is_institution_admin_of(institution_id)) with check (public.is_institution_admin_of(institution_id));

-- certificate integrity
create or replace function public.certificates_guard() returns trigger language plpgsql set search_path = public as $$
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
  else
    if old.status = 'revoked' and new.status <> 'revoked' then
      raise exception 'Revoked certificates cannot be reactivated';
    end if;
    if new.certificate_code <> old.certificate_code or new.student_id <> old.student_id or new.institution_id <> old.institution_id then
      raise exception 'Certificate identity fields cannot be changed';
    end if;
    if new.status = 'revoked' and old.status <> 'revoked' then new.revoked_at := now(); end if;
  end if;
  return new;
end $$;
create trigger certificates_guard before insert or update on public.certificates
  for each row execute function public.certificates_guard();

-- institution signup: create institution + profile + admin role
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare inst uuid;
begin
  if new.raw_user_meta_data->>'signup_type' = 'institution' then
    insert into public.institutions (name, institution_code, official_email)
      values (new.raw_user_meta_data->>'institution_name', new.raw_user_meta_data->>'institution_code', new.email)
      returning id into inst;
    insert into public.profiles (id, full_name, institution_id)
      values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), inst);
    insert into public.user_roles (user_id, role) values (new.id, 'institution_admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;