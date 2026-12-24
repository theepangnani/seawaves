-- A former admin can be deleted. Their access goes; what they did stays, without their name.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values ('dddddddd-0000-4000-8000-000000000001', 'tap-former@example.test');
insert into public.admins (user_id) values ('dddddddd-0000-4000-8000-000000000001');
insert into public.audit_log (actor, action) values ('dddddddd-0000-4000-8000-000000000001', 'tap-removal');
insert into public.inquiries (name, phone, age_group, question, contacted_at, contacted_by)
  values ('tap-removal', '1', 'U9', 'Q', now(), 'dddddddd-0000-4000-8000-000000000001');

select lives_ok(
  $$ delete from auth.users where id = 'dddddddd-0000-4000-8000-000000000001' $$,
  'an admin with history can be deleted');
select is_empty(
  $$ select 1 from public.admins where user_id = 'dddddddd-0000-4000-8000-000000000001' $$,
  'their admin access is gone');
select results_eq(
  $$ select actor from public.audit_log where action = 'tap-removal' $$,
  $$ values (null::uuid) $$, 'their audit entries stay, without their name');
select results_eq(
  $$ select contacted_by, contacted_at is not null from public.inquiries where name = 'tap-removal' $$,
  $$ values (null::uuid, true) $$, 'the question still counts as contacted');

select * from finish();
rollback;
