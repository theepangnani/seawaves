-- Who can reach what. Grants and policies are tested separately on purpose: either one alone
-- would hide a hole in the other.
begin;
create extension if not exists pgtap with schema extensions;
select plan(56);

-- Fixtures -----------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'tap-admin@example.test'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'tap-member@example.test');
insert into public.admins (user_id) values ('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.programs (id, slug, title, age_group, status) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'tap-open',     'Open',     'U9', 'open'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'tap-closed',   'Closed',   'U9', 'closed'),
  ('bbbbbbbb-0000-4000-8000-000000000003', 'tap-draft',    'Draft',    'U9', 'draft'),
  ('bbbbbbbb-0000-4000-8000-000000000004', 'tap-archived', 'Archived', 'U9', 'archived');
insert into public.program_coaches (program_id, display_name)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 'TAP coach');
insert into public.enrollments
  (program_id, parent_name, parent_email, parent_phone, child_first, child_last, child_dob,
   photo_consent, emergency_contact, privacy_notice_version, status)
  values ('bbbbbbbb-0000-4000-8000-000000000001', 'P', 'p@example.test', '1', 'C', 'L',
          '2019-01-01', false, 'E', 'v', 'enrolled');
insert into public.inquiries (name, phone, age_group, question) values ('N', '1', 'U9', 'Q');
insert into public.audit_log (action) values ('tap');
insert into public.rate_limits (ip_hash, bucket, window_start) values ('tap', 'tap', now());

-- Structure: covers objects added by later migrations as well -------------------------------
select is_empty(
  $$ select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'RLS is on for every table in public');

select bag_eq(
  $$ select c.relname::text, priv from pg_class c,
       unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) priv
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f')
        and has_any_column_privilege('anon', c.oid, priv) $$,
  $$ values ('programs', 'SELECT'), ('site_settings', 'SELECT') $$,
  'anon holds only SELECT on programs and site_settings, on any table, view or column');

select is_empty(
  $$ select c.relname, r, priv from pg_class c,
       unnest(array['anon','authenticated']) r, unnest(array['TRUNCATE','TRIGGER']) priv
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','m','f')
        and has_table_privilege(r, c.oid, priv) $$,
  'neither API role can TRUNCATE (RLS does not cover it) or add triggers');

select is_empty(
  $$ select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace
      and c.relkind in ('v','m')
      and has_any_column_privilege('authenticated', c.oid, 'SELECT') $$,
  'no view in public is readable by signed-in users (a view can bypass RLS)');

select bag_eq(
  $$ select tablename::text, policyname::text from pg_policies
      where schemaname = 'public' and roles && array['anon','public']::name[] $$,
  $$ values ('programs', 'programs_public_read'), ('site_settings', 'site_settings_read') $$,
  'no policy applies to anon outside programs and site_settings');

select is_empty(
  $$ select policyname from pg_policies
      where schemaname = 'storage' and roles && array['anon','public']::name[] $$,
  'no storage policy applies to anon');

select is_empty(
  $$ select p.oid::regprocedure from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and has_function_privilege('anon', p.oid, 'EXECUTE') $$,
  'anon can execute no function in public');

select bag_eq(
  $$ select p.proname::text from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and has_function_privilege('authenticated', p.oid, 'EXECUTE') $$,
  $$ values ('is_admin') $$,
  'signed-in users can execute only is_admin()');

select is_empty(
  $$ select p.oid::regprocedure from pg_proc p
      where p.pronamespace = 'public'::regnamespace and p.prosecdef
        and not coalesce(p.proconfig @> array['search_path=""'], false) $$,
  'every SECURITY DEFINER function pins an empty search_path');

select ok(has_function_privilege('service_role', 'public.enroll(jsonb)', 'EXECUTE'),
  'service_role can execute enroll()');
select ok(has_function_privilege('service_role',
  'public.check_rate_limit(text,text,int,int)', 'EXECUTE'),
  'service_role can execute check_rate_limit()');
select is_empty(
  $$ select c.relname, priv from pg_class c,
       unnest(array['SELECT','INSERT','UPDATE','DELETE']) priv
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
        and not has_table_privilege('service_role', c.oid, priv) $$,
  'service_role can read and write every table');

-- anon --------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.enrollments',     '42501', null, 'anon: enrollments');
select throws_ok('select * from public.inquiries',       '42501', null, 'anon: inquiries');
select throws_ok('select * from public.program_coaches', '42501', null, 'anon: program_coaches');
select throws_ok('select * from public.audit_log',       '42501', null, 'anon: audit_log');
select throws_ok('select * from public.admins',          '42501', null, 'anon: admins');
select throws_ok('select * from public.rate_limits',     '42501', null, 'anon: rate_limits');
select results_eq(
  $$ select slug from public.programs where slug like 'tap-%' order by slug $$,
  $$ values ('tap-closed'), ('tap-open') $$, 'anon sees open and closed programs');
select is_empty(
  $$ select slug from public.programs where status not in ('open','closed') $$,
  'anon sees no draft or archived program');
select throws_ok($$ insert into public.programs (slug, title, age_group) values ('x','x','U9') $$,
  '42501', null, 'anon cannot create programs');
select throws_ok($$ insert into public.inquiries (name, phone, age_group, question)
  values ('x','x','U9','x') $$, '42501', null, 'anon cannot insert inquiries directly');
select throws_ok('update public.site_settings set pii_names = true',
  '42501', null, 'anon cannot change the switches');
select results_eq(
  $$ select pii_names or pii_age or pii_phone or pii_email or pii_jersey or pii_photos
       from public.site_settings $$, array[false], 'every switch is off by default');
select throws_ok($$ select * from public.enroll('{}'::jsonb) $$,
  '42501', null, 'anon cannot run enroll()');
select throws_ok($$ select public.check_rate_limit('x','x',1,1) $$,
  '42501', null, 'anon cannot run check_rate_limit()');
select throws_ok('select public.is_admin()', '42501', null, 'anon cannot run is_admin()');

-- signed in, not an admin -------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"aaaaaaaa-0000-4000-8000-000000000002","role":"authenticated"}';
select is(public.is_admin(), false, 'member is not an admin');
select is_empty('select 1 from public.enrollments',     'member: enrollments');
select is_empty('select 1 from public.inquiries',       'member: inquiries');
select is_empty('select 1 from public.program_coaches', 'member: program_coaches');
select is_empty('select 1 from public.audit_log',       'member: audit_log');
select is_empty('select 1 from public.admins',          'member: admins');
select throws_ok('select 1 from public.rate_limits', '42501', null, 'member: rate_limits');
select is_empty(
  $$ select slug from public.programs where status not in ('open','closed') $$,
  'member sees no draft or archived program');
select is_empty('update public.site_settings set pii_names = true returning 1',
  'member cannot change the switches');
select is_empty($$ update public.programs set title = 'x' returning 1 $$,
  'member cannot edit programs');
select is_empty('delete from public.enrollments returning 1', 'member cannot delete enrollments');
select throws_ok($$ insert into public.programs (slug, title, age_group) values ('x','x','U9') $$,
  '42501', null, 'member cannot create programs');
select throws_ok($$ insert into public.admins values ('aaaaaaaa-0000-4000-8000-000000000002') $$,
  '42501', null, 'member cannot make themselves an admin');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('program-covers','x') $$,
  '42501', null, 'member cannot upload a cover');
select throws_ok($$ select * from public.enroll('{}'::jsonb) $$,
  '42501', null, 'member cannot run enroll()');
select throws_ok($$ select public.check_rate_limit('x','x',1,1) $$,
  '42501', null, 'member cannot run check_rate_limit()');

-- admin -------------------------------------------------------------------------------------
set local request.jwt.claims =
  '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.is_admin(), true, 'admin is an admin');
select isnt_empty('select 1 from public.enrollments',     'admin reads enrollments');
select isnt_empty('select 1 from public.inquiries',       'admin reads inquiries');
select isnt_empty('select 1 from public.program_coaches', 'admin reads program_coaches');
select isnt_empty('select 1 from public.audit_log',       'admin reads audit_log');
select isnt_empty($$ select 1 from public.programs where status = 'draft' $$,
  'admin reads draft programs');
select isnt_empty($$ update public.programs set title = 'x' where slug = 'tap-draft' returning 1 $$,
  'admin edits programs');
select isnt_empty('update public.site_settings set pii_names = true returning 1',
  'admin changes the switches');
select throws_ok($$ insert into public.admins values ('aaaaaaaa-0000-4000-8000-000000000002') $$,
  '42501', null, 'admin cannot add admins from the app (SW-08: by hand only)');
select throws_ok($$ insert into public.audit_log (action) values ('forged') $$,
  '42501', null, 'admin session cannot write audit rows');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('program-covers','x.png') $$,
  'admin can upload a cover');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('other','x.png') $$,
  '42501', null, 'the cover policy covers only its own bucket');
reset role;

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets
      where id = 'program-covers' $$,
  $$ values (true, 5242880::bigint, array['image/jpeg','image/png','image/webp']) $$,
  'cover bucket: public URLs, 5 MB, jpg/png/webp only');

select * from finish();
rollback;
