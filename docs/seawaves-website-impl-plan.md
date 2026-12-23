# Implementation Plan: Seawaves Academy Website — Release 1

**Version**: 1.0 · **Date**: 2026-12-23 · **Status**: Draft for Gate-3 approval
**PRD**: [seawaves-website-prd.md](seawaves-website-prd.md) · **Design**: [seawaves-website-design.md](seawaves-website-design.md)
**Target**: Release 1 (SW-01 … SW-08) live by **2026-12-31**.

---

## §0 Ground rules for every stream

1. **Follow the design.** Implement exactly the section assigned to you. If the design is wrong or silent, stop and ask; don't improvise schema, routes or personal-data handling.
2. **Branching.** Branch **off `integrate/sw-r1`** after the Rule 3b local-ahead check. Open the PR **into `integrate/sw-r1`, never `master`**. One stream = one branch = one PR.
3. **File ownership.**
   - Only edit files your stream owns (table in §2).
   - Shared files: `app/layout.tsx`, `app/admin/(guarded)/layout.tsx`, `components/Nav.tsx`, `components/AdminNav.tsx`, `lib/**` foundations, `supabase/migrations/0001_init.sql`, `package.json`. S0a and S0b own these.
   - Wave 2 streams may **add** files under `lib/` but must not edit S0a or S0b files. If a change is needed, raise it in the PR body for the integration session to apply.
   - Exception: `package.json` dependency additions are allowed. Note them in the PR body. The integration session resolves lockfile conflicts.
4. **Personal-data rules (non-negotiable):**
   - Public routes read data only through `lib/public/*`.
   - Public code never imports `lib/db/*`.
   - Public data types (DTOs) are built field by field, never by copying a whole row (`...row`).
   - Data whose switch is off is **not fetched**.
   - No caching on pages that render program data.
5. **Migrations.** Only S0b writes `0001_init.sql`. If a later stream needs schema changes, it adds a **new** numbered migration (`0002_<stream>.sql`); never edit 0001 after it's merged. Every migration must run cleanly with `supabase db reset`.
6. **Tests.** Run targeted tests only (never the full suite): your stream's unit, pgTAP and e2e specs, plus `npm run lint`, `npm run typecheck` and `npm run build`. Run the mutation checks named for your stream and paste the results in the PR body.
7. **PR body must include:**
   - Rule 3 file-lock output;
   - Rule 4 master-overlap output;
   - "targeted runs only (no full suite, per user)";
   - mutation-check results;
   - any shared-file change requests.
8. **Forbidden for stream sessions:** merging to master, deploying, touching production Supabase or Vercel, editing secrets.

---

## §1 Waves and timeline

| Wave | When | Streams |
|---|---|---|
| Founder pre-work | Dec 23–24 | merge the docs PR; create Supabase, Vercel and Resend accounts; domain |
| Setup | Dec 24 | create `integrate/sw-r1` from `master` |
| Wave 1 (foundation) | Dec 24–25 | **S0a** app scaffold and shell · **S0b** database schema, RLS, enroll function, seed |
| Wave 2 (features) | Dec 26–28 | **S1** public content · **S2** admin sign-in and programs · **S3** public programs and Facebook previews · **S4** enrollment and inquiry · **S5** admin data and switches |
| Wave 3 (gate) | Dec 28–29 | **S6** personal-data leak gate and cross-stream mutation checks |
| Integration | Dec 29 | merge everything, full verification of `integrate/sw-r1`, one PR to master |
| Release | Dec 30–31 | founder approves the merge → founder approves the deploy → production migration → Facebook check |

---

## §2 Streams

### S0a: App scaffold and shell (foundation)
**Design refs:** §1, §3 (structure), §3.4 `requireAdmin`, §3.5 email wrapper, §3.6 branding, §4.

**Owns:**
- `package.json`
- `next.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.*`, `.eslintrc*`
- `vitest.config.ts`, `playwright.config.ts`
- `.env.example`, `.gitignore`
- `app/layout.tsx`, `app/globals.css`, `app/not-found.tsx`
- `components/Nav.tsx`, `components/Footer.tsx`, `components/AdminNav.tsx`, `components/ui/*`
- `app/admin/(guarded)/layout.tsx`
- `lib/db/service.ts`, `lib/db/session.ts`, `lib/auth/requireAdmin.ts`
- `lib/pii/settings.ts`, `lib/pii/redact.ts` (generic helper + types)
- `lib/forms/rateLimit.ts`, `lib/email/send.ts`, `lib/audit.ts`
- `public/logo.png`, `public/og-default.jpg`
- `.github/workflows/ci.yml`

**Work:**
1. Set up Next.js 15 with the App Router, TypeScript (strict) and Tailwind. Add the brand colours as CSS variables and set up the fonts with next/font.
2. Build the public shell: Nav with links to Home, About, Programs, Teams & Seasons, Workshops, Events and Contact; Footer with legal-name placeholder, Est. 2023, Markham ON and a Privacy link. Copy the logo into `public/`.
3. Build the admin shell: a layout that calls `requireAdmin()`, and AdminNav with links to Dashboard, Programs, Enrollments, Inquiries and Privacy (target pages may 404 until Wave 2).
4. Database clients:
   - `lib/db/service.ts`: `import 'server-only'`, service-role client.
   - `lib/db/session.ts`: session client using `@supabase/ssr`.
5. `requireAdmin()`: read the session, call the `is_admin` RPC, `notFound()` on failure.
6. `getPiiSettings()`: read `site_settings`, never cached. `redact()` builds the public object from an explicit allow-list of fields (design §3.1).
7. Helpers:
   - `rateLimit(bucket, limit, windowSec)` stores a hashed IP in `rate_limits`, salted with `IP_HASH_SALT`.
   - `sendEmail()` wraps Resend; failures return an error and never throw.
   - `audit()` writes to `audit_log`.
8. Add the ESLint `no-restricted-imports` rule: `app/(public)/**` and `app/programs/**` may not import `lib/db/*`.
9. npm scripts: `lint`, `typecheck`, `test` (vitest), `test:e2e` (playwright), `db:reset`, `db:test`.
10. CI: lint, typecheck, unit tests and build on pull requests. pgTAP and e2e run with Supabase CLI in Docker.

**Tests:** unit tests for `redact` (allow-list, with each switch on and off), `rateLimit` (window rollover) and `sendEmail` (error path); a lint check that the guard rule fires on a fixture file.

**Mutation checks:** change `redact` to copy the whole row → the unit test fails. Remove the lint rule → the fixture check fails.

**Model:** Opus (cross-cutting foundations; security-sensitive clients and the admin guard).

### S0b: Database schema, RLS, enroll function and seed (foundation)
**Design refs:** §2, §2.1, §2.2.

**Owns:** `supabase/config.toml`, `supabase/migrations/0001_init.sql`, `supabase/seed.sql`, `supabase/tests/*.sql`.

**Work:**
1. `supabase init`. Write `0001_init.sql` exactly as the design describes: enums, all tables, the unique index, the `site_settings` row, `is_admin()`, RLS on **every** table with the policies in §2.1, the `enroll(jsonb)` function with grants revoked from anon and authenticated, and storage bucket `program-covers` (public read, admin write).
2. Seed data:
   - 3 programs: an open U9 program with capacity 2; a closed U13 program; a draft U16 program.
   - Coaches with names `ZZLEAK_COACH_*`.
   - One enrollment with personal values `ZZLEAK_*`.
   - One inquiry.
   - A local admin user (`admin@example.test`) plus the `admins` row.
3. pgTAP tests:
   - anon can't select from `enrollments`, `inquiries`, `program_coaches`, `audit_log`, `admins` or `rate_limits`;
   - anon sees only open and closed programs;
   - anon can't run `enroll()`;
   - `enroll()`: capacity → waitlist; deadline passed → `ENROLL_CLOSED`; draft → `ENROLL_CLOSED`; duplicate → `unique_violation`; out-of-range birth year → `flagged`;
   - non-admin authenticated users can't update `site_settings`.

**Tests:** `supabase db reset && supabase test db`.

**Mutation checks:** remove `for update` and the capacity branch → the waitlist test fails. Add `create policy … to anon` on `enrollments` → the anon test fails.

**Model:** Opus (RLS and security-sensitive migration).

### S1: Public content pages (SW-01)
**Design refs:** §3 (`app/(public)`), §3.6.

**Owns:** `app/(public)/page.tsx`, `about/`, `workshops/`, `events/`, `teams/`, `contact/page.tsx` (layout only; S4 adds the form component), `privacy/`, `content/*.mdx`, `components/Hero.tsx`, `components/WaveSvg.tsx`, `public/images/*`.

**Work:**
1. Hero: logo, layered SVG waves (respects `prefers-reduced-motion`), the "waves never stop" story, CTAs to `/programs` and `/contact`.
2. Content pages in MDX. Copy is **tightened from the ideas doc** (typos fixed, meaning kept) and marked `<!-- COPY: pending owner approval -->`.
3. About: background, vision, mission; coaches, volunteers and sponsors as role cards **without names**.
4. Teams & Seasons: U9/U13/U16 rep and development groups; Summer May–Sep and Winter Oct–Apr; "Registration open all year".
5. Events: 2023, 2024 and 2025 sections with placeholder image slots (non-identifiable only).
6. Privacy notice: what's collected, why, retention (2 years), contact placeholder, version `2026-12-v1`.
7. Contact page: a slot for `<InquiryForm/>`, imported from `components/InquiryForm.tsx`, which S4 provides. Until then, render a stub that S4 replaces.

**Tests:** a Playwright smoke test (every public route returns 200 with no console errors); an axe accessibility check on Home; Lighthouse mobile of 90 or higher for Performance and Accessibility on Home, run locally.

**Mutation check:** remove an `alt` attribute on the hero logo → the axe test fails.

**Model:** Sonnet. Why it's safe: purely presentational, no data access or personal data, clear spec, and the smoke and axe tests catch regressions.

**Traps:** no names or faces anywhere; don't edit `Nav`, `Footer` or `layout` (owned by S0a); `InquiryForm` belongs to S4.

### S2: Admin sign-in and program management (SW-08, SW-02)
**Design refs:** §3.2 (`saveProgram`, `setStatus`, `uploadCover`), §3.4.

**Owns:** `app/admin/login/*`, `app/auth/callback/route.ts`, `app/admin/(guarded)/page.tsx` (stub dashboard; S5 fills it in), `app/admin/(guarded)/programs/**`, `lib/admin/programs.ts`, `lib/forms/programSchema.ts`, `components/admin/ProgramForm.tsx`.

**Work:**
1. Magic-link login page and auth callback; sign-out.
2. Programs list with status badges; create and edit form with every field from PRD SW-02; coaches editor (rows in `program_coaches`); slug generated automatically and editable; Draft → Open → Closed → Archived controls.
3. Cover upload: JPG, PNG or WebP of 5 MB or less, into `program-covers`.
4. After each save: `audit()`, then `revalidatePath('/programs')`.
5. Every server action calls `requireAdmin()` first.

**Tests:**
- Unit: zod schema checks for slug, capacity and dates.
- E2E: a signed-out visitor at `/admin/programs` gets a 404; an admin creates → publishes → the program appears at `/programs/<slug>` (uses S3's page, so the assertion lands in integration if S3 isn't merged yet); cover upload rejects a 6 MB file and a `.txt` file.

**Mutation check:** remove `requireAdmin()` from `saveProgram` → the e2e test "anon action call rejected" fails.

**Model:** Opus (auth and admin, security-sensitive).

### S3: Public program pages and Facebook previews (SW-03)
**Design refs:** §3.1, §3.3.

**Owns:** `lib/public/programs.ts`, `app/programs/page.tsx`, `app/programs/[slug]/page.tsx`, `components/ProgramCard.tsx`, `components/ShareButton.tsx`.

**Work:**
1. `PublicProgram` data type and `getOpenPrograms()` / `getProgramBySlug()`. These query `program_coaches` **only if `pii_names` is on**; build the object field by field; work out `isFull`.
2. `/programs`: list with an age-group filter. `/programs/[slug]`: `dynamic = 'force-dynamic'`, `generateMetadata` with Open Graph and Twitter tags (design §3.3), Enroll now button (hidden if closed or past deadline; "Full — join waitlist" if full), share button.
3. Draft and archived programs → 404.

**Tests:**
- Unit: `getProgramBySlug` with `pii_names` off makes no query to `program_coaches` (spy) and the result has no `coaches` key.
- E2E: the seeded open program shows all the preview tags; a closed program shows "Enrollment closed"; with the switch off the page HTML has no `ZZLEAK_COACH`; with it on, the coach name is present.

**Mutation check:** delete the `pii_names` check → the unit and e2e tests fail.

**Model:** Opus (the public personal-data path).

**Traps:** no `...row`; don't import `lib/db/*` from `app/programs/**` (lint enforces it; put data access in `lib/public`).

### S4: Enrollment and inquiry flows (SW-04, SW-05)
**Design refs:** §2.2 (calling `enroll`), §3.2 (`enrollAction`, `inquireAction`), §3.5.

**Owns:** `app/programs/[slug]/enroll/**`, `lib/forms/enrollSchema.ts`, `lib/forms/inquirySchema.ts`, `lib/actions/enroll.ts`, `lib/actions/inquire.ts`, `components/EnrollForm.tsx`, `components/InquiryForm.tsx`, `lib/email/templates/*`.

**Work:**
1. Enrollment form with every PRD SW-04 field, a hidden honeypot field, a required privacy checkbox (with the notice version) and per-child photo consent.
2. `enrollAction`: honeypot check → `rateLimit('enroll', 5, 600)` → zod validation → `enroll` function → emails (committee: medical yes/no only; parent: only if `PARENT_EMAILS_ENABLED`) → write `*_notified_at` or `notify_error` → redirect to `/done?status=`.
3. Error mapping: `ENROLL_CLOSED` → "Enrollment closed — contact us"; `unique_violation` → "This child is already enrolled"; age flag → a warning on the done page.
4. `InquiryForm` and `inquireAction`: same pattern; inquiry stored, committee emailed, "We'll contact you within 24 hours."

**Tests:**
- Unit: schemas; error mapping; an email failure still returns success and sets `notify_error`.
- E2E: happy path; the third enrollment in the capacity-2 seed program → waitlist; duplicate rejected; honeypot submission silently dropped; 6th submission rate-limited; inquiry happy path.

**Mutation checks:** remove the rate-limit call → the e2e rate-limit test fails. Make an email failure throw → the unit test fails.

**Model:** Opus (personal-data intake, abuse controls).

**Traps:** never log personal fields to the console; medical notes never in emails; the Contact page file belongs to S1 (only provide `InquiryForm`).

### S5: Admin data, dashboard and personal-data switches (SW-06, SW-07 admin side)
**Design refs:** §3.2 (`setPiiSwitch`, `setEnrollmentStatus`, `markContacted`, CSV route), §6.

**Owns:** `app/admin/(guarded)/enrollments/**`, `app/admin/(guarded)/inquiries/**`, `app/admin/(guarded)/privacy/**`, `app/admin/(guarded)/audit/**`, `app/api/admin/enrollments.csv/route.ts`, `lib/admin/enrollments.ts`, `lib/admin/inquiries.ts`, `lib/admin/settings.ts`, `lib/csv.ts`, `components/admin/DashboardCounts.tsx`.

**Work:**
1. Enrollments: filter by program and status; change status; delete (for privacy requests), with an audit entry.
2. Inquiries: list; mark contacted (records time and admin).
3. Dashboard counts (enrollments per program, inquiries this month, average response time). S2 owns the dashboard page and exports the counts component; S5 provides `DashboardCounts` and the integration session wires it in.
4. Privacy page: six switches with descriptions; each change → `audit()` with old and new values.
5. CSV export per program: `requireAdmin()`, formula-injection escaping in `lib/csv.ts`, streamed response, `audit('export')`.
6. Read-only audit log view.

**Tests:**
- Unit: `lib/csv.ts` escaping of `=`, `+`, `-`, `@`.
- E2E: an anonymous request to the CSV route gets a 404; an admin turns `pii_names` on → an audit row exists; status change; mark contacted.

**Mutation checks:** remove `requireAdmin()` from the CSV route → the e2e test fails. Remove the escaping → the unit test fails.

**Model:** Opus (personal-data export, admin authorization).

### S6: Personal-data leak gate and cross-stream mutation checks (SW-07 verification)
**Design refs:** §5 (PII leak gate), §6.

**Owns:** `tests/e2e/pii-leak.spec.ts`, `tests/e2e/helpers/routes.ts`, `docs/release-checklist.md`.

**Work:**
1. List every public route: static pages plus every open and closed seeded program.
2. With all switches off: fetch each route's raw HTML (including `<head>` and the inline `__next_f` payload) and the RSC payload; fail if any `ZZLEAK_` value appears.
3. Turn each switch on in turn and confirm only that field appears (for names: coach names). Then turn it off and confirm it's gone on the very next request (no caching).
4. Run the cross-stream mutation checks: S3 `pii_names` check, S0b capacity check, S5 CSV `requireAdmin`. Record the results in the PR body.
5. Write `docs/release-checklist.md`: a manual page-source check, the Facebook Sharing Debugger check, the admin MFA check, and email deliverability.

**Model:** Opus (regression-test design; must fail if the fix is reverted).

---

## §3 Integration (`integrate/sw-r1` → `master`)
1. Run the Rule 3b local-ahead check on `integrate/sw-r1`.
2. Confirm all stream PRs are merged into the integration branch. Resolve lockfile conflicts. Apply any shared-file change requests from stream PR bodies, such as wiring `DashboardCounts` into the dashboard.
3. On the integration branch: `npm ci && npm run lint && npm run typecheck && npm run build && npm test && supabase db reset && supabase test db && npm run test:e2e`. This is the release gate, scoped to this new repo's own suites, which together are its targeted set. If the owner prefers, the e2e run can be narrowed to the affected specs.
4. Two `/pr-review` passes: pass 1 on Sonnet, pass 2 on Opus at the merge gate. Fix findings on the integration branch.
5. Open **one** PR to `master` with the Rule 3 and Rule 4 evidence. **Stop and wait for the owner to say "merge".**

---

## §4 Release
1. **Founder:** approve the merge to master (separate from deploy).
2. **Founder:** approve the deploy explicitly. Then:
   - `supabase link --project-ref <prod>` → `supabase db push`, migrations only, **no seed**;
   - create the production admin user and run `insert into admins`;
   - `vercel --prod` from master. Automatic deploys from Git are disabled (see Founder actions).
3. Check after deploy:
   - Run `docs/release-checklist.md`.
   - Create one real program and run it through the Facebook Sharing Debugger.
   - Send a test enrollment and a test inquiry, confirm the committee emails arrive, then delete the test rows.
4. Point the domain at Vercel, if the DNS is ready.
5. **Founder:** share the first program on Facebook.

---

## §5 Rollback
- **Vercel:** promote the previous deployment (instant).
- **Database:** Release 1 is the first migration, so there's no earlier data to protect. If later migrations fail, add a forward fix as a new migration; never edit an applied one.
- **Kill switch for personal data:** all switches off in admin. It takes effect on the next request because pages are never cached.

---

## §6 Scope-cut order if Dec 31 is at risk
1. S5 dashboard counts.
2. S3 share button (keep the preview tags).
3. Waitlist UI text (the database still records waitlist status).
4. The S2 coach editor (coach names can be added in the console).

**Never cut:** S0b RLS, S3 personal-data gating, S6 leak gate, `requireAdmin` anywhere.

---

<!-- Parallel execution plan and session prompts: appended after GitHub issues are filed (Gate 3.5). -->
