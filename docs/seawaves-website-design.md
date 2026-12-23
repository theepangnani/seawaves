# Solution Design: Seawaves Academy Website

**Version**: 1.0 · **Date**: 2026-12-23 · **Status**: Draft for Gate-2 approval
**PRD**: [seawaves-website-prd.md](seawaves-website-prd.md) · **Scope**: Release 1 (SW-01 … SW-08) in detail. Release 2 (SW-09 … SW-12) is covered only far enough to make sure Release 1 won't block it.

---

## 1. Architecture overview

```
              Facebook crawler / parents (mobile)
                          │  HTTPS
                          ▼
   ┌──────────────────── Vercel ────────────────────┐
   │  Next.js (App Router, TypeScript)              │
   │   • Public pages   (content in /content/*.mdx) │
   │   • /programs, /programs/[slug]  (SSR, dynamic)│
   │   • Server Actions: enroll, inquire            │
   │   • /admin/*  (server-checked admin role)      │
   │   • lib/public/*  ← the ONLY public read path  │
   │        └─ lib/pii/redact.ts (switch filter)    │
   └───────┬──────────────────────────┬─────────────┘
           │ service-role (server only)│ user session (admin)
           ▼                          ▼
   ┌──────────────── Supabase ───────────────────────┐
   │ Postgres + RLS   Auth (admin)   Storage (covers)│
   └─────────────────────────────────────────────────┘
           │
           ▼
        Resend (email: committee notify, parent confirm)
```

**Key principles**
1. **One public read path.** Public pages get data only through `lib/public/*`. Every result there passes through `redact()` and is returned as a fixed-shape public object (DTO) that has no fields for personal information unless its switch is on. Public pages never query the database directly.
2. **Defence in depth for personal information:**
   - Tables an anonymous visitor can read contain **no personal information at all**.
   - Personal information lives only in tables that have **no anonymous access** under the row-level security (RLS) rules.
   - So even the public `anon` key, which is visible in the browser by design, can't reach it.
3. **No caching on pages that can show personal information.** Program pages are rendered fresh on every request (`dynamic = 'force-dynamic'`). Turning a switch off therefore takes effect at once, with no risk of stale cached pages. Traffic is low (under 1,000 visits a day), so the cost is negligible.
4. **All writes go through server actions** using the service-role key, after validation and rate limiting. Visitors are never given direct insert rights in RLS.

---

## 2. Data model (Postgres, `supabase/migrations/`)

```sql
-- 0001_init.sql
create type program_status    as enum ('draft','open','closed','archived');
create type age_group         as enum ('U9','U13','U16','Other');
create type enrollment_status as enum ('enrolled','waitlist','cancelled','flagged');

create table programs (               -- NO PII in this table (anon-readable when open/closed)
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  description_md text not null default '',
  age_group age_group not null,
  birth_year_min int, birth_year_max int,
  season text, start_date date, end_date date,
  schedule_text text, location text,
  capacity int check (capacity is null or capacity > 0),
  enroll_deadline timestamptz,
  price_text text,
  cover_path text,                     -- storage path in bucket 'program-covers'
  status program_status not null default 'draft',
  created_at timestamptz default now(), updated_at timestamptz default now()
);

create table program_coaches (        -- PII (names): no anon access
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs(id) on delete cascade,
  display_name text not null, sort int default 0
);

create table enrollments (            -- PII: no anon access
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs(id),
  parent_name text not null, parent_email text not null, parent_phone text not null,
  child_first text not null, child_last text not null, child_dob date not null,
  photo_consent boolean not null,
  medical_notes text,
  emergency_contact text not null,
  privacy_notice_version text not null, consent_at timestamptz not null default now(),
  status enrollment_status not null,
  age_flag boolean not null default false,
  committee_notified_at timestamptz, parent_notified_at timestamptz, notify_error text,
  created_at timestamptz default now()
);
create unique index enrollments_no_dupe on enrollments
  (program_id, lower(child_first), lower(child_last), child_dob) where status <> 'cancelled';

create table inquiries (              -- PII: no anon access
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text not null,
  age_group text not null check (age_group in ('U9','U13','U16','Not sure')),
  question text not null,
  contacted_at timestamptz, contacted_by uuid references auth.users(id),
  committee_notified_at timestamptz, notify_error text,
  created_at timestamptz default now()
);

create table site_settings (          -- single row; switches are not PII themselves
  id int primary key default 1 check (id = 1),
  pii_names boolean not null default false,
  pii_age boolean not null default false,
  pii_phone boolean not null default false,
  pii_email boolean not null default false,
  pii_jersey boolean not null default false,
  pii_photos boolean not null default false,
  privacy_notice_version text not null default '2026-12-v1'
);
insert into site_settings default values;

create table admins (user_id uuid primary key references auth.users(id) on delete cascade);

create table audit_log (
  id bigint generated always as identity primary key,
  actor uuid references auth.users(id), action text not null,
  target text, before jsonb, after jsonb, at timestamptz default now()
);

create table rate_limits (            -- ip_hash = sha256(ip || IP_HASH_SALT); no raw IPs stored
  ip_hash text not null, bucket text not null, window_start timestamptz not null,
  count int not null default 0, primary key (ip_hash, bucket, window_start)
);
```

**Release 2 additions (planned, not built in Release 1):**
- `profiles` (user_id, role: parent or coach, approved_at);
- `enrollments.parent_user_id` (nullable; linked later by matching email);
- `media` (uploader, status pending/approved/rejected, path, album, `child_ids[]`), in a private bucket.

Nothing in Release 1 needs restructuring for this. Those are only new tables and columns.

### 2.1 RLS

```sql
create function is_admin() returns boolean language sql stable security definer
  set search_path = public as $$ select exists(select 1 from admins where user_id = auth.uid()) $$;

alter table programs enable row level security;         -- (all tables: RLS enabled)
create policy programs_public_read on programs for select to anon, authenticated
  using (status in ('open','closed'));
create policy programs_admin_all on programs for all to authenticated
  using (is_admin()) with check (is_admin());

-- program_coaches, enrollments, inquiries, audit_log, rate_limits, admins:
--   NO anon policy at all.  Admin: `for all to authenticated using (is_admin())`
--   (audit_log: admin select only; inserts via service role).
-- site_settings: anon/authenticated SELECT allowed (flags only); UPDATE admin only.
```

The service-role key bypasses RLS. It is used **only** in `lib/db/service.ts`, which is marked `import 'server-only'`, so it can never end up in browser code.

### 2.2 Enrollment function (atomic capacity, waitlist and duplicate handling)

```sql
create function enroll(p jsonb) returns table(id uuid, status enrollment_status, age_flag boolean)
language plpgsql security definer set search_path = public as $$
declare prog programs; taken int; st enrollment_status; flag boolean := false; dob date;
begin
  select * into prog from programs where programs.id = (p->>'program_id')::uuid for update;
  if prog is null or prog.status <> 'open'
     or (prog.enroll_deadline is not null and now() > prog.enroll_deadline) then
    raise exception 'ENROLL_CLOSED';
  end if;
  dob := (p->>'child_dob')::date;
  if (prog.birth_year_min is not null and extract(year from dob) < prog.birth_year_min)
  or (prog.birth_year_max is not null and extract(year from dob) > prog.birth_year_max) then
    flag := true;
  end if;
  select count(*) into taken from enrollments e
   where e.program_id = prog.id and e.status in ('enrolled','flagged');
  st := case when prog.capacity is not null and taken >= prog.capacity then 'waitlist'
             when flag then 'flagged' else 'enrolled' end;
  insert into enrollments(...) values (...) returning enrollments.id into id;  -- dup → unique_violation
  status := st; age_flag := flag; return next;
end $$;
revoke all on function enroll(jsonb) from anon, authenticated;   -- service role only
```

The server action maps `ENROLL_CLOSED` to "Enrollment closed — contact us" and a duplicate (`unique_violation`) to "This child is already enrolled".

---

## 3. Application structure

```
app/
  (public)/page.tsx, about/, workshops/, events/, teams/, contact/, privacy/
  programs/page.tsx                 # list of open programs, age-group filter
  programs/[slug]/page.tsx          # SSR, generateMetadata → OG tags, force-dynamic
  programs/[slug]/enroll/page.tsx   # form (client component) → enrollAction
  programs/[slug]/enroll/done/page.tsx
  admin/(guarded)/layout.tsx        # requireAdmin() server check
  admin/(guarded)/page.tsx          # dashboard counts
  admin/(guarded)/programs/…        # list / new / [id]/edit
  admin/(guarded)/enrollments/…     # filter, status change, CSV route
  admin/(guarded)/inquiries/…
  admin/(guarded)/privacy/page.tsx  # PII switches
  admin/login/page.tsx
  api/admin/enrollments.csv/route.ts
content/*.mdx                       # page copy (edited via PR)
lib/
  db/service.ts      # server-only service-role client
  db/session.ts      # @supabase/ssr cookie-session client (admin)
  auth/requireAdmin.ts
  public/programs.ts # getOpenPrograms(), getProgramBySlug() → PublicProgram DTO
  pii/redact.ts      # redact(dto, settings) – single enforcement point
  pii/settings.ts    # getPiiSettings() (uncached per request)
  forms/schemas.ts   # zod: EnrollmentInput, InquiryInput, ProgramInput
  forms/rateLimit.ts
  email/send.ts      # Resend wrapper; templates in email/templates/*
  audit.ts
supabase/migrations/*.sql, supabase/tests/*.sql (pgTAP)
tests/unit/*, tests/e2e/* (Playwright)
```

### 3.1 How the switches are enforced (SW-07)

```ts
// lib/public/programs.ts
export type PublicProgram = {
  slug: string; title: string; descriptionHtml: string; ageGroup: string;
  season?: string; dates?: string; schedule?: string; location?: string;
  priceText?: string; coverUrl: string; status: 'open'|'closed';
  isFull: boolean; coaches?: string[];          // present ONLY if pii_names
};
```
- `getProgramBySlug()` reads the `programs` row. It queries `program_coaches` **only if `settings.pii_names` is true**: personal data that isn't fetched can't leak.
- `redact()` is applied as a final pass. It builds the object by listing allowed fields one by one, never by copying the row wholesale (`...row`).
- The metadata function (`generateMetadata`) and the page both use this same object.
- The admin pages use their own separate data types (`Admin*`) and never import from `lib/public`.
- **Lint guard:** an ESLint `no-restricted-imports` rule stops anything under `app/(public)` and `app/programs` from importing `lib/db/*`.

### 3.2 Server actions

| Action | Who can call it | Steps |
|---|---|---|
| `enrollAction(form)` | public | honeypot check → rate limit (5 per IP per 10 min, bucket `enroll`) → zod validation → `enroll()` RPC → send emails (committee + parent) → write `*_notified_at`, or `notify_error` on failure → redirect to `/done?status=enrolled\|waitlist` |
| `inquireAction(form)` | public | honeypot check → rate limit → zod validation → insert → committee email → confirmation |
| `saveProgram / setStatus` | admin | `requireAdmin()` → zod validation → upsert → audit log → `revalidatePath('/programs')` |
| `uploadCover` | admin | type (jpg, png, webp) and size (≤ 5 MB) checks → bucket `program-covers` (public read, admin write) |
| `setPiiSwitch` | admin | `requireAdmin()` → update `site_settings` → audit log with old and new values |
| `setEnrollmentStatus`, `markContacted` | admin | `requireAdmin()` → update → audit log |
| `GET /api/admin/enrollments.csv?program=` | admin | `requireAdmin()` → stream the CSV (with spreadsheet formula injection escaped) → audit `export` |

**Email failures never block enrollment.** The enrollment row is written first, emails second.

### 3.3 Facebook previews (SW-03)
- `generateMetadata()` returns `openGraph: { title, description (first 160 chars of plain text), url: SITE_URL/programs/slug, type: 'website', images: [{ url: coverUrl ?? '/og-default.jpg', width: 1200, height: 630 }] }` plus a `summary_large_image` Twitter card.
- The cover image is served from Supabase Storage's public URL, so the Facebook crawler can fetch it.
- The default preview image `public/og-default.jpg` is the logo on a navy wave background.
- **Share button:** uses `navigator.share` on phones and copy-link on desktop.

### 3.4 Admin sign-in (SW-08)
- Supabase Auth with email magic links. Public sign-up is disabled in project settings.
- `requireAdmin()` reads the session from cookies, then checks `is_admin()` and returns 404 on failure, so the admin area isn't revealed to outsiders.
- The first admin is added by hand: the user is created in the Supabase dashboard, then `insert into admins` is run.
- **Two-factor sign-in (TOTP MFA):** recommended, using Supabase MFA. Enforcing it for the admin role is a Release 1 stretch goal.

### 3.5 Email
- Resend from `no-reply@<domain>`, with `reply-to` set to the committee address.
- **Templates:**
  - `committee-enrollment`: program, parent contact, child name and age, a medical flag (yes/no only, not the notes), and a link to the admin page.
  - `parent-confirmation`: program details and the status (enrolled or waitlist).
  - `committee-inquiry`.
- If the domain's DNS isn't ready, send from Resend's shared test domain to the committee only, and hold parent confirmations behind the env var `PARENT_EMAILS_ENABLED`.

### 3.6 Content and branding

> **UI method:** all UI is designed, built and reviewed with the `ui-craft` skill (see impl plan §0 rule 9). The values below are starting inputs. The source of truth is the DTCG token file `design/tokens/seawaves.tokens.json` and `docs/design-system.md`, both produced by S0a in ui-craft Design mode. Release 1 is light theme only.
- **Brand colours:**
  - `--navy #0B2A5B`
  - `--sky #4FB3F0`
  - `--white #FFFFFF`
  - `--foam #E8F4FD`
  - `--flag-red #E63B2E` (sparingly)
- **Fonts:** a heavy rounded sans for display (e.g. "Baloo 2" via next/font) and "Inter" for body text.
- **Hero:** an SVG wave layered under the logo, with motion turned off for users who prefer reduced motion (`prefers-reduced-motion`).
- **Copy:** MDX files in `content/`. Wording is tightened from the ideas doc and approved by the owner.
- **Photos:** non-identifiable only, kept in `public/images/`, compressed with `next/image`.

---

## 4. Environment and secrets

| Variable | Where it's used | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser and server | anon key is safe because RLS blocks everything personal |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | never prefixed `NEXT_PUBLIC_` |
| `RESEND_API_KEY`, `EMAIL_FROM`, `COMMITTEE_EMAIL` | server | |
| `SITE_URL` | server | used for Facebook preview URLs |
| `IP_HASH_SALT` | server | rate-limit hashing |
| `PARENT_EMAILS_ENABLED` | server | fallback switch for parent emails |

- **Production:** stored in Vercel project env vars.
- **Local:** `.env.local`, git-ignored, with `.env.example` committed.

---

## 5. Testing strategy

| Layer | Tool | Must cover |
|---|---|---|
| Unit | Vitest | `redact()` for every switch combination; zod schemas; CSV formula-injection escaping; rate limiter |
| DB | pgTAP via `supabase test db` | anon can't select from `enrollments`, `inquiries`, `program_coaches` or `audit_log`; anon sees only open/closed programs; `enroll()` covers capacity → waitlist, deadline → closed, duplicates → rejected, age → flagged; anon can't execute `enroll()` |
| E2E | Playwright (against local Supabase) | enroll happy path; closed and full programs; inquiry; admin login guard; program create → publish → public page shows preview tags |
| **PII leak gate** | Playwright | seed known personal values (e.g. `ZZLEAK_*`) → fetch every public route with all switches off → fail if any seeded value appears in the HTML, preview tags or `__next` payload. Turn `pii_names` on → coach name appears; turn it off → gone on the next request |
| Static | ESLint + `tsc --noEmit` + `next build` | includes the `no-restricted-imports` guard |

**Mutation checks the plan will name:**
- delete the `pii_names` check in `getProgramBySlug` → the leak gate must fail;
- drop `for update` / the capacity check → the pgTAP waitlist test must fail;
- remove `requireAdmin()` from the CSV route → the E2E admin guard must fail.

---

## 6. Security and compliance analysis

| Threat | Control |
|---|---|
| Personal data leaks through public HTML, preview tags or the React payload | single public read path, data types listed field by field, data not fetched when its switch is off, no caching, leak gate in CI |
| Direct Supabase REST queries with the public anon key | no anon RLS on personal-data tables; coaches split out of `programs` |
| Service-role key exposed in the browser | `server-only` import, env var naming, lint check |
| Admin area reached by an unauthorized user | `requireAdmin()` in the layout **and** in each action and route, plus RLS `is_admin()` |
| Spam or abuse of the forms | honeypot field; IP-hash rate limit; no raw IPs stored |
| CSV formula injection | prefix `'` on cells starting with `= + - @` |
| Cover image abuse | type and size checks; admin-only uploads |
| PIPEDA: consent and access | consent records stored (time and notice version); privacy page; admin delete on request; medical notes admin-only and left out of emails |
| Stale personal data in caches after a switch is turned off | force-dynamic rendering on any page that can show personal data |

**Data retention (stated in the privacy notice):** enrollments are kept for 2 years after the program ends, then deleted by an admin. Automating that is a later task.

---

## 7. Trade-offs and decisions

| Decision | Alternatives | Why |
|---|---|---|
| Next.js + Supabase on Vercel | Wix/Squarespace; TeamSnap; FastAPI + React on Cloud Run (the owner's other stack) | server rendering for Facebook previews, managed sign-in, RLS and storage, free tier, and Release 2 extends it without a rebuild. Cloud Run + FastAPI would mean more setup than the Dec 31 deadline allows |
| Force-dynamic rendering | ISR/static with on-demand revalidation | guarantees a switch change takes effect at once; traffic is low |
| Writes only through server actions | anon insert via RLS | one validation and rate-limit choke point; smaller attack surface |
| Content in MDX in the repo | headless CMS | the owner is technical; zero extra services; Release 1 speed |
| Coaches in a separate table | `programs.coach_names` column | keeps `programs` free of personal data, so anon read can stay simple |
| Magic-link admin sign-in | password | no password storage; one admin |

---

## 8. Open items carried forward
1. Domain and committee mailbox, owned by the site owner. Fallback: `*.vercel.app` and Resend's test domain.
2. The club's registered legal name and privacy contact, for the footer and privacy page.
3. Approval of the tightened copy, and choice of launch photos.
4. The repo `seawaves` must exist before Gate 3.5 (GitHub issues).
