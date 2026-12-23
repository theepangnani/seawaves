begin;
create extension if not exists pgtap with schema extensions;
select plan(8);
set local role service_role;

-- now() is fixed inside this transaction, so all calls fall in the same window.
select results_eq(
  $$ select public.check_rate_limit('tap-ip', 'enroll', 3, 600) from generate_series(1, 5) $$,
  array[true, true, true, false, false], 'allows exactly the limit, then refuses');
select results_eq(
  $$ select count from public.rate_limits where ip_hash = 'tap-ip' $$, array[5],
  'one row per window, counting every attempt');
select ok(public.check_rate_limit('tap-ip', 'inquire', 3, 600), 'buckets are independent');
select ok(public.check_rate_limit('tap-ip2', 'enroll', 3, 600), 'visitors are independent');

-- Move the full window into the past: the next one starts from zero.
update public.rate_limits set window_start = window_start - interval '600 seconds'
  where ip_hash = 'tap-ip' and bucket = 'enroll';
select ok(public.check_rate_limit('tap-ip', 'enroll', 3, 600), 'a new window starts fresh');

select throws_ok($$ select public.check_rate_limit('tap-ip', 'enroll', null, 600) $$,
  '22023', 'RATE_LIMIT_INVALID', 'null limit is an error, not a null answer');
select throws_ok($$ select public.check_rate_limit('tap-ip', 'enroll', 3, 0) $$,
  '22023', 'RATE_LIMIT_INVALID', 'zero window');
select throws_ok($$ select public.check_rate_limit(null, 'enroll', 3, 600) $$,
  '22023', 'RATE_LIMIT_INVALID', 'missing ip hash');

select * from finish();
rollback;
