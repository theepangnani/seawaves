# Solution Design: Seawaves Academy Website

**Version**: 1.0 · **Date**: 2026-12-23 · **Status**: Draft for Gate-2 approval
**PRD**: [seawaves-website-prd.md](seawaves-website-prd.md) · **Scope**: Release 1 (SW-01 … SW-08) in detail. Release 2 (SW-09 … SW-12) is covered only far enough to make sure Release 1 won't block it.

---

## 1. Architecture overview

```
              Facebook crawler / parents (mobile)
                          │  HTTPS
                          ▼
   ┌────────── Hostinger (managed Node.js) ─────────┐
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
3. **No caching on pages that can show personal information.** Program pages are rendered fresh on every request (`dynamic = 'force-dynamic'`). Turning a switch off therefore takes effect at once, with no risk of stale cached pages. Traffic is low (under 1,000 visits a day), so the cost is negligible. Every page and API answer is also sent as `no-store`, so Hostinger's CDN keeps no copy (`next.config.ts`).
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
  privacy_notice_version text not null default '2026-12-v1' -- not read; the version is in lib/privacyNotice.ts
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

### 2.1 Grants and RLS

`supabase/migrations/0001_init.sql` is the source of truth. Two independent layers protect personal data, and pgTAP tests each one separately:

1. **Grants.** Supabase's defaults grant everything in `public` to `anon` and `authenticated`, and Postgres grants EXECUTE on every new function to `PUBLIC`. So every table and function is revoked first (functions from `PUBLIC` too), then granted explicitly.
2. **RLS**, enabled on every table.

| Object | anon | signed in, not admin | admin (signed-in session) |
|---|---|---|---|
| `programs` | read open/closed | read open/closed | full |
| `site_settings` (flags only) | read | read | read, update |
| `program_coaches`, `enrollments`, `inquiries` | none | nothing (no rows) | full |
| `audit_log`, `admins` | none | nothing (no rows) | read only |
| `rate_limits` | none | none | none |
| `is_admin()` | none (permission error) | runs, returns false | runs, returns true |
| `enroll()`, `check_rate_limit()` | none | none | none |
| bucket `program-covers` | by public URL only, no listing | same as anon | full |

- The service role can use everything. Audit rows are written by the service role. Admins are added by hand (SW-08), so an admin session can't create another admin.
- `is_admin()` and `enroll()` are SECURITY DEFINER with `search_path = ''` and fully qualified names.
- **Later migrations** must revoke and grant explicitly in the same way. The pgTAP structure tests cover all of `public`, so a new exposed table, view or function fails them.

The service-role key bypasses RLS. It is used **only** in `lib/db/service.ts`, which is marked `import 'server-only'`, so it can never end up in browser code.

### 2.2 Database functions (service role only)

#### `enroll(p jsonb) returns table(id uuid, status enrollment_status, age_flag boolean)`

Atomic capacity, waitlist and duplicate handling. It is the only way to create an enrollment: a direct insert skips the capacity lock. It returns one row, so call `.rpc('enroll', { p }).single()`.

**Keys of `p`:** `program_id`, `parent_name`, `parent_email`, `parent_phone`, `child_first`, `child_last`, `child_dob` (YYYY-MM-DD), `photo_consent`, `emergency_contact`, `privacy_notice_version`; optional `medical_notes`. Text is trimmed.

1. Check the input.
2. Lock the program row (`for update`), so concurrent enrollments are counted one at a time.
3. Check that the program exists, is open and is before its deadline.
4. Set `age_flag` when the birth year is outside the range.
5. Count `enrolled` + `flagged` against the capacity, then insert.

| Program | Birth year | `status` | `age_flag` |
|---|---|---|---|
| has room | in range | `enrolled` | false |
| has room | out of range | `flagged` | true |
| full | in range | `waitlist` | false |
| full | out of range | `waitlist` | true |

| Error message | Code | Meaning | Shown to the parent |
|---|---|---|---|
| `ENROLL_CLOSED` | `P0001` | program missing, not open, or past its deadline | "Enrollment closed — contact us" |
| `ENROLL_DUPLICATE` | `23505` (`unique_violation`) | this child already has a live enrollment in this program | "We may already have this enrollment. Contact us to check." |
| `ENROLL_INVALID` | `22023` | a required field is missing, blank or malformed | field errors from zod; this is only the backstop |

The errors never contain the submitted values. Postgres's own duplicate message would include the child's name and birth date, and it ends up in logs.

#### `check_rate_limit(p_ip_hash text, p_bucket text, p_limit int, p_window_sec int) returns boolean`

Counts one attempt and returns true while it is within the limit (true = allowed). The count is an atomic upsert, so parallel requests can't both take the last slot. Null or non-positive arguments raise `RATE_LIMIT_INVALID` (`22023`). The caller passes the salted hash, never the raw IP.

Windows are fixed and aligned to the clock, so up to twice the limit can pass around a window boundary. Rows are not cleaned up automatically yet.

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
  - `committee-enrollment`: program, parent contact, child name and age, a medical flag (yes/no only, not the notes), the status (enrolled or waitlist, and whether to check the age), and a link to the admin page.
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

- **Production:** entered in the website's build settings at Hostinger. A changed `NEXT_PUBLIC_` value needs a redeploy; the others need a restart.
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
| Next.js + Supabase | Wix/Squarespace; TeamSnap; FastAPI + React on Cloud Run (the owner's other stack) | server rendering for Facebook previews, managed sign-in, RLS and storage, free tier, and Release 2 extends it without a rebuild. Cloud Run + FastAPI would mean more setup than the Dec 31 deadline allows |
| Hostinger managed Node.js hosting (decided 2026-12-24, #26) | Vercel, the original choice; a VPS | the owner's choice, and it costs less than a paid Vercel plan. Vercel's free plan is for personal or non-commercial use, which may not cover a club that charges fees. A VPS would leave server security to the club |
| Supabase stays | Hostinger's MySQL | MySQL has no row-level security, sign-in or file storage, so the protection of family data would have to be rebuilt |
| Build with webpack | Turbopack, the Next.js default | Hostinger's build servers lack a system library that Turbopack needs from Next.js 16.3.3 on |
| Force-dynamic rendering | ISR/static with on-demand revalidation | guarantees a switch change takes effect at once; traffic is low |
| Writes only through server actions | anon insert via RLS | one validation and rate-limit choke point; smaller attack surface |
| Content in MDX in the repo | headless CMS | the owner is technical; zero extra services; Release 1 speed |
| Coaches in a separate table | `programs.coach_names` column | keeps `programs` free of personal data, so anon read can stay simple |
| Magic-link admin sign-in | password | no password storage; one admin |

---

## 8. Open items carried forward
1. Domain and committee mailbox, owned by the site owner. Fallback: Hostinger's temporary address and Resend's test domain.
2. The club's registered legal name and privacy contact, for the footer and privacy page.
3. Approval of the tightened copy, and choice of launch photos.
4. The repo `seawaves` must exist before Gate 3.5 (GitHub issues).
