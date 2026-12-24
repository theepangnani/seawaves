-- LOCAL DEVELOPMENT AND TESTS ONLY. Never run this against a hosted project: it creates an admin
-- with a published password. Production needs nothing from here (settings row and bucket are in
-- the migration). All data is fictional.
--
-- Personal values the leak test must search for (match case-insensitively):
--   every text field contains   ZZLEAK_
--   phones                      416-555-0199 (enrollment), 416-555-0198 (emergency contact),
--                               416-555-0197 (inquiry)
--   child date of birth         2019-02-13
--
-- Local admin sign-in: admin@example.test / seawaves-local-admin (or a magic link, read at
-- http://127.0.0.1:54324).

do $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'seed.sql refuses to run: this database already has users';
  end if;
end $$;

insert into public.programs
  (id, slug, title, description_md, age_group, birth_year_min, birth_year_max, season,
   start_date, end_date, schedule_text, location, capacity, enroll_deadline, price_text, status)
values
  ('00000000-0000-4000-8000-000000000009', 'u9-open', 'U9 Learn to Play',
   'First touches, small-sided games and **lots of fun**.', 'U9', 2018, 2020, 'Summer 2027',
   '2027-05-03', '2027-08-27', 'Mondays 6:00-7:00 pm', 'Example Park, Markham', 2,
   '2099-12-31 23:59:59+00', 'Free', 'open'),
  ('00000000-0000-4000-8000-000000000013', 'u13-closed', 'U13 Development Squad',
   'Technical training and friendly matches.', 'U13', 2014, 2017, 'Winter 2027',
   '2027-01-11', '2027-03-26', 'Wednesdays 7:00-8:30 pm', 'Example Dome, Markham', 20,
   null, '$120 by e-transfer', 'closed'),
  ('00000000-0000-4000-8000-000000000016', 'u16-draft', 'U16 Summer Camp',
   'Draft program. The public must not see it.', 'U16', 2011, 2013, 'Summer 2027',
   '2027-07-05', '2027-07-16', 'Weekdays 9:00 am-3:00 pm', 'Example Park, Markham', null,
   null, 'To be announced', 'draft');

insert into public.program_coaches (program_id, display_name, sort) values
  ('00000000-0000-4000-8000-000000000009', 'ZZLEAK_COACH_U9_HEAD', 0),
  ('00000000-0000-4000-8000-000000000009', 'ZZLEAK_COACH_U9_ASSISTANT', 1),
  ('00000000-0000-4000-8000-000000000013', 'ZZLEAK_COACH_U13', 0),
  ('00000000-0000-4000-8000-000000000016', 'ZZLEAK_COACH_U16', 0);

-- Takes one of the two U9 places, so one more enrollment fits before the waitlist starts.
select public.enroll(jsonb_build_object(
  'program_id', '00000000-0000-4000-8000-000000000009',
  'parent_name', 'ZZLEAK_PARENT_NAME',
  'parent_email', 'ZZLEAK_PARENT_EMAIL@example.test',
  'parent_phone', '416-555-0199',
  'child_first', 'ZZLEAK_CHILD_FIRST',
  'child_last', 'ZZLEAK_CHILD_LAST',
  'child_dob', '2019-02-13',
  'photo_consent', false,
  'medical_notes', 'ZZLEAK_MEDICAL_NOTES',
  'emergency_contact', 'ZZLEAK_EMERGENCY_CONTACT 416-555-0198',
  'privacy_notice_version', '2026-12-v1'
));

insert into public.inquiries (name, phone, age_group, question) values
  ('ZZLEAK_INQUIRY_NAME', '416-555-0197', 'U13', 'ZZLEAK_INQUIRY_QUESTION');

-- GoTrue can't read NULL in the token columns, hence the empty strings.
insert into auth.users
  (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
   raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
   confirmation_token, recovery_token, email_change, email_change_token_new)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000ad',
   'authenticated', 'authenticated', 'admin@example.test',
   extensions.crypt('seawaves-local-admin', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

insert into auth.identities
  (user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values
  ('00000000-0000-4000-8000-0000000000ad', '00000000-0000-4000-8000-0000000000ad', 'email',
   '{"sub":"00000000-0000-4000-8000-0000000000ad","email":"admin@example.test","email_verified":true}',
   now(), now(), now());

insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000000ad');
