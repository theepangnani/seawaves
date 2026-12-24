-- Removing a former admin's sign-in must work even if they changed a switch or answered a question.
-- The rows they left stay, without their name. public.admins already goes with the user (on delete cascade).
alter table public.audit_log
  drop constraint audit_log_actor_fkey,
  add constraint audit_log_actor_fkey foreign key (actor) references auth.users (id) on delete set null;

alter table public.inquiries
  drop constraint inquiries_contacted_by_fkey,
  add constraint inquiries_contacted_by_fkey foreign key (contacted_by) references auth.users (id) on delete set null;
