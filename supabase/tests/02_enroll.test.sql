begin;
create extension if not exists pgtap with schema extensions;
create extension if not exists pgrowlocks with schema extensions;
select plan(24);

insert into public.programs
  (id, slug, title, age_group, birth_year_min, birth_year_max, capacity, enroll_deadline, status)
values
  ('cccccccc-0000-4000-8000-000000000001', 'tap-cap2',    'Cap 2',    'U9', 2018, 2020, 2,    null, 'open'),
  ('cccccccc-0000-4000-8000-000000000002', 'tap-late',    'Late',     'U9', null, null, null, now() - interval '1 second', 'open'),
  ('cccccccc-0000-4000-8000-000000000003', 'tap-draft',   'Draft',    'U9', null, null, null, null, 'draft'),
  ('cccccccc-0000-4000-8000-000000000004', 'tap-closed',  'Closed',   'U9', null, null, null, null, 'closed'),
  ('cccccccc-0000-4000-8000-000000000005', 'tap-archive', 'Archived', 'U9', null, null, null, null, 'archived'),
  ('cccccccc-0000-4000-8000-000000000006', 'tap-free',    'No cap',   'U9', 2018, 2020, null, now() + interval '1 day', 'open');

-- Builds a valid payload for program n; `extra` overrides fields.
create function pg_temp.kid(n int, first text, extra jsonb default '{}') returns jsonb
language sql as $$
  select jsonb_build_object(
    'program_id', 'cccccccc-0000-4000-8000-00000000000' || n,
    'parent_name', 'Parent', 'parent_email', 'p@example.test', 'parent_phone', '1',
    'child_first', first, 'child_last', 'Tap', 'child_dob', '2019-06-01',
    'photo_consent', true, 'emergency_contact', 'E', 'privacy_notice_version', 'v1') || extra
$$;

-- Run as the role the app uses, so its grants are exercised too.
set local role service_role;

-- capacity
select results_eq($$ select status::text, age_flag from public.enroll(pg_temp.kid(1, 'A')) $$,
  $$ values ('enrolled', false) $$, 'first of two places: enrolled');
select results_eq($$ select status::text, age_flag
    from public.enroll(pg_temp.kid(1, 'B', '{"child_dob":"2012-01-01"}')) $$,
  $$ values ('flagged', true) $$, 'birth year too early: flagged');
select results_eq($$ select status::text, age_flag from public.enroll(pg_temp.kid(1, 'C')) $$,
  $$ values ('waitlist', false) $$, 'full (the flagged child holds a place): waitlist');
select results_eq($$ select status::text, age_flag
    from public.enroll(pg_temp.kid(1, 'D', '{"child_dob":"2012-01-01"}')) $$,
  $$ values ('waitlist', true) $$, 'full and out of range: waitlist, and the age flag is kept');
select results_eq($$ select status::text, age_flag from public.enrollments
    where program_id = 'cccccccc-0000-4000-8000-000000000001' and child_first = 'D' $$,
  $$ values ('waitlist', true) $$, 'both facts are stored');
update public.enrollments set status = 'cancelled'
  where program_id = 'cccccccc-0000-4000-8000-000000000001' and child_first = 'A';
select results_eq($$ select status::text from public.enroll(pg_temp.kid(1, 'E')) $$,
  array['enrolled'], 'a cancelled enrollment frees its place');

-- age range
select results_eq($$ select status::text, age_flag
    from public.enroll(pg_temp.kid(6, 'Min', '{"child_dob":"2018-01-01"}')) $$,
  $$ values ('enrolled', false) $$, 'first birth year in range is accepted; no capacity = no limit');
select results_eq($$ select status::text, age_flag
    from public.enroll(pg_temp.kid(6, 'Max', '{"child_dob":"2020-12-31"}')) $$,
  $$ values ('enrolled', false) $$, 'last birth year in range is accepted');
select results_eq($$ select status::text, age_flag
    from public.enroll(pg_temp.kid(6, 'Late', '{"child_dob":"2021-01-01"}')) $$,
  $$ values ('flagged', true) $$, 'birth year too late: flagged');

-- closed
select throws_ok($$ select * from public.enroll(pg_temp.kid(2, 'A')) $$, 'P0001', 'ENROLL_CLOSED', 'deadline passed');
select throws_ok($$ select * from public.enroll(pg_temp.kid(3, 'A')) $$, 'P0001', 'ENROLL_CLOSED', 'draft');
select throws_ok($$ select * from public.enroll(pg_temp.kid(4, 'A')) $$, 'P0001', 'ENROLL_CLOSED', 'closed');
select throws_ok($$ select * from public.enroll(pg_temp.kid(5, 'A')) $$, 'P0001', 'ENROLL_CLOSED', 'archived');
select throws_ok($$ select * from public.enroll(pg_temp.kid(9, 'A')) $$, 'P0001', 'ENROLL_CLOSED', 'missing program');

-- duplicates
select throws_ok($$ select * from public.enroll(
    pg_temp.kid(6, ' mIN ', '{"child_last":"TAP","child_dob":"2018-01-01"}')) $$,
  '23505', 'ENROLL_DUPLICATE', 'same child, other case and spacing: unique_violation');
select lives_ok($$ select * from public.enroll(pg_temp.kid(6, 'Min')) $$,
  'same name with another birth date is another child');
select lives_ok($$ select * from public.enroll(pg_temp.kid(1, 'A')) $$,
  'a cancelled child can enroll again');

-- bad input
select throws_ok($$ select * from public.enroll(pg_temp.kid(6, '  ')) $$,
  '22023', 'ENROLL_INVALID', 'blank required field');
select throws_ok($$ select * from public.enroll(pg_temp.kid(6, 'X') - 'photo_consent') $$,
  '22023', 'ENROLL_INVALID', 'missing photo consent is never assumed');
select throws_ok($$ select * from public.enroll(pg_temp.kid(6, 'X') - 'privacy_notice_version') $$,
  '22023', 'ENROLL_INVALID', 'missing privacy notice version');
select throws_ok($$ select * from public.enroll(pg_temp.kid(6, 'X', '{"child_dob":"2019-02-31"}')) $$,
  '22023', 'ENROLL_INVALID', 'a malformed date is refused without echoing it');
reset role;

-- Postgres's own duplicate message contains the child's name and birth date.
create function pg_temp.duplicate_error_detail() returns text language plpgsql as $$
declare d text;
begin
  perform public.enroll(pg_temp.kid(6, 'Max', '{"child_dob":"2020-12-31"}'));
  return 'no error raised';
exception when unique_violation then
  get stacked diagnostics d = pg_exception_detail;
  return d;
end $$;
select is(pg_temp.duplicate_error_detail(), '', 'the duplicate error carries no personal data');

-- One session can't race itself, so check that the lock is really held.
select is_empty($$ select 1 from extensions.pgrowlocks('public.programs') l
    join public.programs p on p.ctid = l.locked_row
   where p.slug = 'tap-draft' and 'For Update' = any (l.modes) $$,
  'control: a program nobody enrolled in is not locked');
select isnt_empty($$ select 1 from extensions.pgrowlocks('public.programs') l
    join public.programs p on p.ctid = l.locked_row
   where p.slug = 'tap-cap2' and 'For Update' = any (l.modes) $$,
  'enroll() holds FOR UPDATE on the program row');

select * from finish();
rollback;
