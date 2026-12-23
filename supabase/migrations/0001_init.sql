-- Seawaves Academy: initial schema (design section 2).
--
-- Personal data (PII) lives only in program_coaches, enrollments and inquiries. Two independent
-- layers protect it, and supabase/tests checks each one on its own:
--   1. table grants: anon has no privilege at all on those tables;
--   2. row-level security: no policy on them applies to anon, and signed-in users need is_admin().
-- Supabase's default privileges grant everything in `public` to anon and authenticated, so every
-- table and function below is revoked first and then granted explicitly. Later migrations must too.

create type public.program_status    as enum ('draft', 'open', 'closed', 'archived');
create type public.age_group         as enum ('U9', 'U13', 'U16', 'Other');
create type public.enrollment_status as enum ('enrolled', 'waitlist', 'cancelled', 'flagged');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- NO PII in this table: anon can read it when the program is open or closed.
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  description_md text not null default '',
  age_group public.age_group not null,
  birth_year_min int,
  birth_year_max int,
  season text,
  start_date date,
  end_date date,
  schedule_text text,
  location text,
  capacity int check (capacity is null or capacity > 0),
  enroll_deadline timestamptz,
  price_text text,
  cover_path text,                      -- storage path in bucket 'program-covers'
  status public.program_status not null default 'draft',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- PII (names)
create table public.program_coaches (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id) on delete cascade,
  display_name text not null,
  sort int default 0
);

-- PII. Rows are created only through enroll(), which holds the capacity lock.
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs (id),
  parent_name text not null,
  parent_email text not null,
  parent_phone text not null,
  child_first text not null,
  child_last text not null,
  child_dob date not null,
  photo_consent boolean not null,
  medical_notes text,
  emergency_contact text not null,
  privacy_notice_version text not null,
  consent_at timestamptz not null default now(),
  status public.enrollment_status not null,
  age_flag boolean not null default false,
  committee_notified_at timestamptz,
  parent_notified_at timestamptz,
  notify_error text,
  created_at timestamptz default now()
);
create unique index enrollments_no_dupe on public.enrollments
  (program_id, lower(child_first), lower(child_last), child_dob) where status <> 'cancelled';

-- PII
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  age_group text not null check (age_group in ('U9', 'U13', 'U16', 'Not sure')),
  question text not null,
  contacted_at timestamptz,
  contacted_by uuid references auth.users (id),
  committee_notified_at timestamptz,
  notify_error text,
  created_at timestamptz default now()
);

-- Exactly one row. The switches are not PII themselves.
create table public.site_settings (
  id int primary key default 1 check (id = 1),
  pii_names boolean not null default false,
  pii_age boolean not null default false,
  pii_phone boolean not null default false,
  pii_email boolean not null default false,
  pii_jersey boolean not null default false,
  pii_photos boolean not null default false,
  privacy_notice_version text not null default '2026-12-v1'
);
insert into public.site_settings default values;

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid references auth.users (id),
  action text not null,
  target text,
  before jsonb,
  after jsonb,
  at timestamptz default now()
);

-- ip_hash = sha256(ip || IP_HASH_SALT). Raw IPs are never stored.
create table public.rate_limits (
  ip_hash text not null,
  bucket text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (ip_hash, bucket, window_start)
);

-- ---------------------------------------------------------------------------
-- Table grants
-- ---------------------------------------------------------------------------

revoke all on
  public.programs, public.program_coaches, public.enrollments, public.inquiries,
  public.site_settings, public.admins, public.audit_log, public.rate_limits
from public, anon, authenticated;

grant select on public.programs, public.site_settings to anon;

-- For signed-in users RLS narrows all of these to admins, except the public reads.
grant select, insert, update, delete on
  public.programs, public.program_coaches, public.enrollments, public.inquiries
to authenticated;
grant select, update on public.site_settings to authenticated;
grant select on public.admins, public.audit_log to authenticated;

grant all on
  public.programs, public.program_coaches, public.enrollments, public.inquiries,
  public.site_settings, public.admins, public.audit_log, public.rate_limits
to service_role;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER so that policies can check membership without reading `admins` as the caller.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated, service_role;

alter table public.programs        enable row level security;
alter table public.program_coaches enable row level security;
alter table public.enrollments     enable row level security;
alter table public.inquiries       enable row level security;
alter table public.site_settings   enable row level security;
alter table public.admins          enable row level security;
alter table public.audit_log       enable row level security;
alter table public.rate_limits     enable row level security;  -- no policy: service role only

create policy programs_public_read on public.programs for select to anon, authenticated
  using (status in ('open', 'closed'));
create policy programs_admin_all on public.programs for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy program_coaches_admin_all on public.program_coaches for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy enrollments_admin_all on public.enrollments for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy inquiries_admin_all on public.inquiries for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy site_settings_read on public.site_settings for select to anon, authenticated
  using (true);
create policy site_settings_admin_update on public.site_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Read-only for admins: admins are added by hand (SW-08), audit rows by the service role.
create policy admins_admin_read on public.admins for select to authenticated
  using ((select public.is_admin()));
create policy audit_log_admin_read on public.audit_log for select to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- enroll(): the only way an enrollment is created. Service role only.
--
-- Errors (none of them carries the submitted values, because Postgres's own messages would put
-- a child's name and birth date into logs):
--   ENROLL_INVALID    22023  a required field is missing, blank or malformed
--   ENROLL_CLOSED     P0001  program missing, not open, or past its deadline
--   ENROLL_DUPLICATE  23505  this child already has a live enrollment in this program
-- ---------------------------------------------------------------------------

create function public.enroll(p jsonb)
returns table (id uuid, status public.enrollment_status, age_flag boolean)
language plpgsql volatile security definer set search_path = ''
as $$
-- The output columns share names with enrollments columns, so every column reference below is
-- qualified and every local variable starts with v_.
declare
  v_program    public.programs;
  v_new        public.enrollments;
  v_birth_year int;
  v_taken      int;
begin
  begin
    v_new.program_id    := (p ->> 'program_id')::uuid;
    v_new.child_dob     := (p ->> 'child_dob')::date;
    v_new.photo_consent := (p ->> 'photo_consent')::boolean;
    v_birth_year        := extract(year from v_new.child_dob);
  exception when data_exception then
    raise exception 'ENROLL_INVALID' using errcode = '22023';
  end;

  v_new.parent_name            := nullif(btrim(p ->> 'parent_name'), '');
  v_new.parent_email           := nullif(btrim(p ->> 'parent_email'), '');
  v_new.parent_phone           := nullif(btrim(p ->> 'parent_phone'), '');
  v_new.child_first            := nullif(btrim(p ->> 'child_first'), '');
  v_new.child_last             := nullif(btrim(p ->> 'child_last'), '');
  v_new.medical_notes          := nullif(btrim(p ->> 'medical_notes'), '');
  v_new.emergency_contact      := nullif(btrim(p ->> 'emergency_contact'), '');
  v_new.privacy_notice_version := nullif(btrim(p ->> 'privacy_notice_version'), '');

  if v_new.program_id is null or v_new.child_dob is null or v_new.photo_consent is null
     or v_new.parent_name is null or v_new.parent_email is null or v_new.parent_phone is null
     or v_new.child_first is null or v_new.child_last is null
     or v_new.emergency_contact is null or v_new.privacy_notice_version is null then
    raise exception 'ENROLL_INVALID' using errcode = '22023';
  end if;

  -- Locks the program so that concurrent enrollments are counted one at a time.
  select prog.* into v_program
    from public.programs prog where prog.id = v_new.program_id for update;
  if not found or v_program.status <> 'open' or now() > v_program.enroll_deadline then
    raise exception 'ENROLL_CLOSED';
  end if;

  v_new.age_flag := coalesce(v_birth_year < v_program.birth_year_min, false)
                 or coalesce(v_birth_year > v_program.birth_year_max, false);

  select count(*) into v_taken from public.enrollments e
   where e.program_id = v_program.id and e.status in ('enrolled', 'flagged');

  -- A full program wins over the age flag; age_flag still records the age problem.
  v_new.status := case
    when v_taken >= v_program.capacity then 'waitlist'
    when v_new.age_flag then 'flagged'
    else 'enrolled'
  end;

  begin
    insert into public.enrollments as e (
      program_id, parent_name, parent_email, parent_phone,
      child_first, child_last, child_dob, photo_consent, medical_notes,
      emergency_contact, privacy_notice_version, status, age_flag
    ) values (
      v_new.program_id, v_new.parent_name, v_new.parent_email, v_new.parent_phone,
      v_new.child_first, v_new.child_last, v_new.child_dob, v_new.photo_consent,
      v_new.medical_notes, v_new.emergency_contact, v_new.privacy_notice_version,
      v_new.status, v_new.age_flag
    ) returning e.id into v_new.id;
  exception when unique_violation then
    raise exception 'ENROLL_DUPLICATE' using errcode = 'unique_violation';
  end;

  return query select v_new.id, v_new.status, v_new.age_flag;
end;
$$;
-- PUBLIC matters: Postgres grants EXECUTE to it on every new function.
revoke all on function public.enroll(jsonb) from public, anon, authenticated;
grant execute on function public.enroll(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- check_rate_limit(): counts one attempt and returns true while it is within the limit.
-- Fixed windows aligned to the epoch. The upsert is atomic, so parallel calls can't both take
-- the last slot. Service role only.
-- ---------------------------------------------------------------------------

create function public.check_rate_limit(
  p_ip_hash text, p_bucket text, p_limit int, p_window_sec int
) returns boolean
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_count int;
begin
  -- A null limit would otherwise return null instead of a decision.
  if p_ip_hash is null or p_bucket is null
     or p_limit is null or p_limit < 1 or p_window_sec is null or p_window_sec < 1 then
    raise exception 'RATE_LIMIT_INVALID' using errcode = '22023';
  end if;

  insert into public.rate_limits as rl (ip_hash, bucket, window_start, count)
  values (
    p_ip_hash, p_bucket,
    to_timestamp(floor(extract(epoch from now()) / p_window_sec) * p_window_sec), 1
  )
  on conflict (ip_hash, bucket, window_start) do update set count = rl.count + 1
  returning rl.count into v_count;

  return v_count <= p_limit;
end;
$$;
revoke all on function public.check_rate_limit(text, text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, text, int, int) to service_role;

-- ---------------------------------------------------------------------------
-- Storage: program covers
-- ---------------------------------------------------------------------------

-- `public` serves files by URL without a policy. There is deliberately no anon SELECT policy: it
-- would only add the ability to list the bucket, including covers of draft programs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('program-covers', 'program-covers', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp']);

create policy program_covers_admin_all on storage.objects for all to authenticated
  using (bucket_id = 'program-covers' and (select public.is_admin()))
  with check (bucket_id = 'program-covers' and (select public.is_admin()));
