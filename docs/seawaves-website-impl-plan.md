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
8. **Forbidden for stream sessions:** merging to master, deploying, touching production Supabase or Hostinger, editing secrets.
9. **UI work uses the `ui-craft` skill.** Every stream that renders a screen invokes it via the Skill tool, in the mode named for that stream:
   - **Design:** S0a, for the design system.
   - **Build:** S1–S5.
   - **Review / Assess:** integration and the test walk-through.

   Requirements:
   - Follow its five rules (accessibility, WCAG 2.2 AA; one clear job per screen; same look, same words, same behaviour; persona shapes content only; simple is earned).
   - Run its **visual loop**: render with `npm run shots`, judge, fix, render again until no CRITICAL or HIGH problem is left.
   - Run the `ui-ux-pro-max` checklist before calling the stream done.
   - Put before-and-after screenshots in the PR body.
   - **Screenshot settings:**
     - 390px and 1280px widths, light theme only (Release 1 has no dark mode; record that decision, don't build one);
     - `reducedMotion: 'reduce'`;
     - fictional `ZZLEAK_`/seed data, local server only, never production;
     - personas: **Parent** for public pages, **Admin** for `/admin`.
   - **Tokens only:** no raw colour, spacing, radius or font values outside `design/tokens/seawaves.tokens.json`.
   - **Reuse the shared components** in `components/ui/*`. If a Wave 2 stream needs a pattern that doesn't exist, add it **once** as a new file `components/ui/<Name>.tsx` (never edit S0a's files) and list it in the PR body. The integration session removes any duplicates.

---

## §1 Waves and timeline

| Wave | When | Streams |
|---|---|---|
| Founder pre-work | Dec 23–24 | merge the docs PR; create Supabase, Hostinger and Resend accounts; domain |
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
- `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs` (Tailwind 4 takes its theme from the generated `app/tokens.css`, so there is no `tailwind.config.ts`)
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
- **Design system:** `design/tokens/seawaves.tokens.json`, `docs/design-system.md`, `scripts/shots.ts`
- **Outside the repo:** the ui-craft project file `~/.claude/skills/ui-craft/projects/seawaves.md`

**Work:**
0. **Design system first, using `ui-craft` in Design mode.** The project has none, so ui-craft Step 0 makes this the first deliverable.
   - (a) Use `bencium-innovative-ux-designer` (through ui-craft) to produce 2–3 visual directions grounded in the logo (navy, sky, white, waves) and design §3.6. Recommend one and record it in `docs/design-system.md` with a one-line reason. The owner can overrule it at PR review.
   - (b) Write the tokens in DTCG format to `design/tokens/seawaves.tokens.json`: colour, type scale, spacing, radius, shadow, motion. Generate the CSS variables and the Tailwind theme from them, so there is one source of truth.
   - (c) Build the shared components in `components/ui/*`, each with designed default, hover, focus, disabled, loading, empty and error states as relevant: Button (primary and secondary), Card, Field (label, help and error text), Select, Checkbox, Badge (status), EmptyState, Toast, Dialog, PageHeader, Section.
   - (d) Write a shared action vocabulary (e.g. "Enroll now", "Save", "Publish", "Close enrollment") in `docs/design-system.md`.
   - (e) `scripts/shots.ts` (`npm run shots -- <routes>`): a Playwright capture at 390 and 1280 widths, light theme, reduced motion, plus axe results, saved to `shots/` (git-ignored).
   - (f) Create the ui-craft project file `projects/seawaves.md`: stack, tokens path, personas (Parent, Admin, Committee; Coach in Release 2), the light-only decision, and the privacy rule "no identifiable children in UI or screenshots". Mention it in the PR body, because it lives outside the repo.
   - Run the visual loop on a `/styleguide` route that shows every component. That route is excluded from production with `notFound()` when `NODE_ENV==='production'`.
1. Set up Next.js (current stable major: 16) with the App Router, TypeScript (strict) and Tailwind. The theme comes from the tokens (step 0b). Set up the fonts with next/font.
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

**UI (ui-craft, Design mode):** follow step 0 above. Put the styleguide screenshots (390 and 1280) and the axe results in the PR body.

**Model:** Opus (cross-cutting foundations; security-sensitive clients and the admin guard; design-system judgment).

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
2. Content pages in MDX. Copy is **tightened from the ideas doc** (typos fixed, meaning kept) and marked `{/* COPY: pending owner approval */}` (MDX does not accept HTML comments).
3. About: background, vision, mission; coaches, volunteers and sponsors as role cards **without names**.
4. Teams & Seasons: U9/U13/U16 rep and development groups; Summer May–Sep and Winter Oct–Apr; "Registration open all year".
5. Events: 2023, 2024 and 2025 sections with placeholder image slots (non-identifiable only).
6. Privacy notice: what's collected, why, retention (2 years), contact placeholder, version `2026-12-v1`.
7. Contact page: a slot for `<InquiryForm/>`, imported from `components/InquiryForm.tsx`, which S4 provides. Until then, render a stub that S4 replaces.

**Tests:** a Playwright smoke test (every public route returns 200 with no console errors); an axe accessibility check on Home; Lighthouse mobile of 90 or higher for Performance and Accessibility on Home, run locally.

**Mutation check:** remove an `alt` attribute on the hero logo → the axe test fails.

**UI (ui-craft, Build mode; persona Parent):**
- Five-second test on Home: "youth soccer club in Markham → see programs / contact us".
- One primary call to action per page; at most 5 top-level nav items in view on mobile (group the rest in the menu if needed). Nav is owned by S0a, so request any change in the PR body.
- Plain-language copy.
- Run the visual loop on every public route; screenshots in the PR.

**Model:** Opus. Previously Sonnet: the ui-craft visual loop and the copy tightening are design judgment, which the model matrix assigns to Opus.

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

**UI (ui-craft, Build mode; persona Admin):**
- **Login:** a single field and one button.
- **Programs list:** a designed empty state ("No programs yet → Create program") and status Badges.
- **Program form:** grouped sections (Basics, Who & when, Enrollment, Cover & coaches) using the shared Field and Select components, with inline errors.
- **Publish** is the primary action; **Archive** is destructive and needs confirmation through the shared Dialog.
- Count the steps for "create and publish a program" and aim for 5 minutes or less. Visual loop screenshots in the PR.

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

**UI (ui-craft, Build mode; persona Parent arriving from Facebook on a phone):**
- At 390px the Enroll now button is visible without scrolling, or sticky at the bottom.
- Open, closed, full and past-deadline states each look clearly different, using the shared Badge and Button components.
- `/programs` has a designed empty state ("No open programs right now → Contact us").
- Program cards use the shared Card.
- Visual loop screenshots of every state in the PR.

**Model:** Opus (the public personal-data path).

**Traps:** no `...row`; don't import `lib/db/*` from `app/programs/**` (lint enforces it; put data access in `lib/public`).

### S4: Enrollment and inquiry flows (SW-04, SW-05)
**Design refs:** §2.2 (calling `enroll`), §3.2 (`enrollAction`, `inquireAction`), §3.5.

**Owns:** `app/programs/[slug]/enroll/**`, `lib/forms/enrollSchema.ts`, `lib/forms/inquirySchema.ts`, `lib/actions/enroll.ts`, `lib/actions/inquire.ts`, `components/EnrollForm.tsx`, `components/InquiryForm.tsx`, `lib/email/templates/*`.

**Work:**
1. Enrollment form with every PRD SW-04 field, a hidden honeypot field, a required privacy checkbox (with the notice version) and per-child photo consent.
2. `enrollAction`: honeypot check → `rateLimit('enroll', 5, 600)` → zod validation → `enroll` function → emails (committee: medical yes/no only; parent: only if `PARENT_EMAILS_ENABLED`) → write `*_notified_at` or `notify_error` → redirect to `/done?status=`.
3. Error mapping: `ENROLL_CLOSED` → "Enrollment closed — contact us"; `unique_violation` → "We may already have this enrollment. Contact us to check."; age flag → a warning on the done page.
4. `InquiryForm` and `inquireAction`: same pattern; inquiry stored, committee emailed, "We'll contact you within 24 hours."

**Tests:**
- Unit: schemas; error mapping; an email failure still returns success and sets `notify_error`.
- E2E: happy path; the third enrollment in the capacity-2 seed program → waitlist; duplicate rejected; honeypot submission silently dropped; 6th submission rate-limited; inquiry happy path.

**Mutation checks:** remove the rate-limit call → the e2e rate-limit test fails. Make an email failure throw → the unit test fails.

**UI (ui-craft, Build mode; persona Parent on a phone):**
- Aim to enroll in 3 minutes or less.
- Fields grouped as: About you, Your child, Health & consent.
- Correct mobile input types: `tel`, `email`, `date`, plus `autocomplete`.
- Labels always visible, never placeholder-only. Errors inline and announced to screen readers (`aria-live`).
- One primary Submit button with a loading state.
- Clear done pages for enrolled, waitlist and age-flag.
- The inquiry form follows the same pattern.
- Visual loop screenshots of every form state (empty, error, submitting, each done variant) in the PR.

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

**UI (ui-craft, Build mode; persona Admin, then Committee):**
- Every list has designed empty, loading and error states.
- Status changes use the shared Badge; delete uses the shared confirmation Dialog.
- **Privacy page:** each switch has a plain-language description of what becomes public, and a clear OFF/ON state. Turning one ON asks for confirmation ("This will show [field] publicly on the website").
- **Dashboard counts:** at most 3 tiles, labelled in plain words.
- Visual loop screenshots in the PR.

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
4. **`ui-craft` Assess, then Review, across the whole Release 1 UI.**
   - Screenshot every public and admin route (`npm run shots`).
   - Check consistency across streams: same components, same words, same behaviour, tokens only, duplicate `components/ui/*` merged.
   - Run the `ui-ux-pro-max` checklist.
   - Fix CRITICAL and HIGH findings through PRs into `integrate/sw-r1`. Attach the before-and-after screenshot set to the master PR.
5. Two `/pr-review` passes: pass 1 on Sonnet, pass 2 on Opus at the merge gate. Fix findings on the integration branch.
6. Open **one** PR to `master` with the Rule 3 and Rule 4 evidence. **Stop and wait for the owner to say "merge".**

---

## §4 Release
1. **Founder:** approve the merge to master (separate from deploy).
2. **Founder:** approve the deploy explicitly. Then:
   - `supabase link --project-ref <prod>` → `supabase db push`, migrations only, **no seed**;
   - create the production admin user and run `insert into admins`;
   - in Hostinger, set the live Supabase values and choose **Redeploy** (branch `master`). Automatic deployment is off (see Founder actions).
3. Check after deploy:
   - Run `docs/release-checklist.md`.
   - Create one real program and run it through the Facebook Sharing Debugger.
   - Send a test enrollment and a test inquiry, confirm the committee emails arrive, then delete the test rows.
4. In Hostinger, choose **Connect domain** and follow its DNS steps. It can take up to 24 hours. Then set `SITE_URL` to the `https://` address, add `SITE_URL/auth/callback` to Supabase's allowed redirect addresses, and redeploy.
5. **Founder:** share the first program on Facebook.

---

## §5 Rollback
- **Hostinger:** Deployments → **Roll back**, and pick the earlier deployment. It keeps up to 2, and clears the CDN cache.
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

## Parallel execution plan and session prompts

Repo: `theepangnani/seawaves` (default branch `master`)
Epic **#1** · Docs PR **#10** · Streams: **#2** S0a · **#3** S0b · **#4** S1 · **#5** S2 · **#6** S3 · **#7** S4 · **#8** S5 · **#9** S6

> `/dev` is a skill only the user can invoke (`disable-model-invocation: true`). Paste these prompts into a new Claude Code session yourself; a session can't start `/dev` on its own.

### 1. Run order

```
FOUNDER: merge docs PR #10  +  create Supabase/Hostinger/Resend accounts, put secrets in Hostinger
   │
   ▼
SETUP  (create integrate/sw-r1 from origin/master)
   │
   ▼
WAVE 1:   S0a #2   S0b #3                       (2 in parallel)
   │      (both merged into integrate/sw-r1)
   ▼
WAVE 2:   S1 #4   S2 #5   S3 #6   S4 #7   S5 #8   (5 in parallel)
   │      (S1, S3, S4 merged; S2, S5 may still be finishing)
   ▼
WAVE 3:   S6 #9
   │      (ALL of S1–S6 merged into integrate/sw-r1)
   ▼
INTEGRATION  → one PR integrate/sw-r1 → master  → STOP: founder says "merge"
   │
   ▼
FOUNDER: approve deploy  → DEPLOY session  → STOP after verification
   │
   ▼
TEST WALK-THROUGH (read-only, any time after deploy; can also run against the preview build locally)
```

### 2. Why some steps must wait

| Step | Waits for | Concrete reason |
|---|---|---|
| Setup | Docs PR #10 merged | streams read the plan from `origin/master`; the integration branch is cut from it |
| S0a #2, S0b #3 | Setup | they branch off `integrate/sw-r1` |
| S1 #4 | S0a, S0b merged | uses `app/layout.tsx`, `Nav`, `Footer`, brand colours (S0a); smoke tests run against the local Supabase schema (S0b) |
| S2 #5 | S0a, S0b merged | `requireAdmin`, `lib/db/session.ts`, `audit()` (S0a); `programs`, `program_coaches`, `is_admin()`, `program-covers` bucket (S0b) |
| S3 #6 | S0a, S0b merged | `redact()`, `getPiiSettings()`, lint guard (S0a); `programs`, `program_coaches`, seed programs and `ZZLEAK_COACH_*` (S0b) |
| S4 #7 | S0a, S0b merged | `rateLimit`, `sendEmail` (S0a); `enroll(jsonb)` function, `enrollments`, `inquiries`, capacity-2 seed program (S0b) |
| S5 #8 | S0a, S0b merged | `requireAdmin`, `audit()` (S0a); `site_settings`, `audit_log`, `enrollments`, `inquiries` (S0b) |
| S6 #9 | S1, S3, S4 merged | the leak gate fetches every public route (S1 pages, S3 program pages, S4 enroll pages); its mutation checks edit S3, S0b and S5 code, so S5 must also be merged before its CSV check runs |
| Integration | S0a–S6 all merged | it ships the whole branch |
| Deploy | master merge **and** separate deploy approval | global Deployment rules |

- **Most sessions running at once:** 5 (Wave 2).
- **Rule:** wait until dependencies are **merged** into `integrate/sw-r1`, not just open as PRs.

### 3. Founder-only actions
1. **Merge docs PR #10.**
2. **Create a Supabase project** (production). Disable public sign-ups in Auth settings. Copy the URL, anon key and service-role key.
3. **Buy a Hostinger web or cloud plan** (not a VPS), then set up a **test copy** first:
   - Connecting the GitHub repo puts the site online at once, and again on every push. So give it a **test** Supabase project with made-up data and a temporary Hostinger address, never the live one.
   - Choose branch `master`, Next.js and Node.js 24.
   - Straight after the first deployment, choose **Auto-deployment → Turn off auto-deployment**, and **⋮ → Turn off pull request previews**.
   - Run the "Hostinger test copy" section of `docs/release-checklist.md`. If a private page is ever cached, don't launch there.
   - The money-back period is 30 days, so test soon after buying. A `.ca` domain is not refundable.
4. **Create a Resend account.** Verify the sending domain (SPF/DKIM/DMARC) once the domain exists; until then use the test sender.
5. **Secrets:** add every env var from design §4 in Hostinger. Keep `.env.local` only on your machine.
6. **Domain and committee mailbox:** register them, then set `COMMITTEE_EMAIL` and `EMAIL_FROM`.
7. **Content:** approve the tightened copy in S1's PR (`{/* COPY: pending owner approval */}` (MDX does not accept HTML comments) markers). Supply the launch photos (non-identifiable only), the club's registered legal name and the privacy contact.
8. **Merge stream PRs into `integrate/sw-r1`** after review. Stream sessions don't merge their own PRs; you say "merge" per PR.
9. **Approve the master merge** of the integration PR.
10. **Approve the production deploy** (separate from the merge) and the production `supabase db push`.
11. **Create the production admin:** invite yourself in the Supabase dashboard, then `insert into admins(user_id) values ('<uuid>');`. Turn on two-step verification for the **mailbox** that receives the sign-in links: whoever can read it can sign in. MFA in Supabase does not protect this sign-in.
12. **Data check:** confirm all six personal-data switches are **off** in production admin before sharing anything.
13. **Facebook:** share the first program after the Sharing Debugger shows the correct preview.

### 4. Session prompts

#### Setup
```
Set up the integration branch for Seawaves Release 1 (epic #1) in repo theepangnani/seawaves.
Do NOT modify the main working directory's files.

1. git fetch origin. Confirm docs PR #10 is merged (gh pr view 10 -R theepangnani/seawaves --json state). If not merged, STOP and tell me.
2. Rule 3b: check whether a local or remote integrate/sw-r1 already exists; if it exists and differs from origin, STOP and report.
3. Create integrate/sw-r1 from origin/master and push it (git push -u origin integrate/sw-r1). This is not master, so pushing it directly is allowed.
4. Comment on epic #1: "Integration branch integrate/sw-r1 created from master @ <sha>."
Forbidden: no commits to master, no deploy, no code changes. Model: Sonnet (mechanical git setup, no logic).
```

#### S0a #2: App scaffold, shell and foundations
```
/dev 2

Feature SW-R1, stream S0a: Next.js scaffold, public/admin shells and shared foundations (lib/db, requireAdmin, redact, rateLimit, sendEmail, audit, lint import guard, CI).
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S0a" exactly, under §0. Design refs: docs/seawaves-website-design.md §1, §3, §3.1, §3.4, §3.5, §3.6, §4.

Branch: feat/2-s0a-scaffold, branched OFF integrate/sw-r1 (in an isolated worktree) after the Rule 3b local-ahead check on integrate/sw-r1. PR INTO integrate/sw-r1, never master.
Model: Opus.

Traps:
- lib/db/service.ts must `import 'server-only'`; the service-role key is never NEXT_PUBLIC_.
- redact() builds DTOs from an explicit allow-list, never `...row`.
- getPiiSettings() is never cached.
- Add the ESLint no-restricted-imports guard (app/(public)/** and app/programs/** may not import lib/db/*).
- Don't create supabase/ files (S0b owns them).
- The logo source is the owner's file seawaves new logo with est 2023.png. Copy it to public/logo.png.
- No real secrets in the repo; commit .env.example only.

UI: invoke the ui-craft skill (Skill tool, skill "ui-craft") in DESIGN mode FIRST: plan §2 S0a step 0. That means 2–3 directions via bencium (recommend one, record it in docs/design-system.md), DTCG tokens in design/tokens/seawaves.tokens.json feeding the CSS vars and Tailwind theme, the components/ui/* shared components with all states, the action vocabulary, scripts/shots.ts, a /styleguide route (404 in production), and the ui-craft project file ~/.claude/skills/ui-craft/projects/seawaves.md. Run the visual loop on /styleguide (390 + 1280, light only) and put the screenshots + axe results in the PR body.
Tests: targeted tests + the mutation checks named in the plan for S0a, plus npm run lint, typecheck and build. Paste the Rule 3 and Rule 4 output and mutation results in the PR body.
Forbidden: no master merge, no deploy, no production Supabase/Hostinger, no secrets edits. Stop after opening the PR and give me the URL.
```

#### S0b #3: Supabase schema, RLS, enroll function, seed, pgTAP
```
/dev 3

Feature SW-R1, stream S0b: supabase/migrations/0001_init.sql (enums, tables, RLS on every table, is_admin(), enroll(jsonb), program-covers bucket), ZZLEAK_ seed, pgTAP tests.
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S0b" exactly, under §0. Design refs: docs/seawaves-website-design.md §2, §2.1, §2.2, §6.

Branch: feat/3-s0b-schema, branched OFF integrate/sw-r1 (isolated worktree) after the Rule 3b check. PR INTO integrate/sw-r1, never master.
Model: Opus.

Traps:
- No anon policy on enrollments, inquiries, program_coaches, audit_log, admins or rate_limits.
- The programs table must hold no personal data.
- REVOKE enroll() from anon and authenticated.
- enroll() locks the program row (FOR UPDATE).
- The seed uses ZZLEAK_ values for every personal field, and the admin user admin@example.test.
- Only touch supabase/**, plus package.json scripts if strictly needed (note it in the PR body).
- Never run against a remote or production Supabase project.

Tests: supabase db reset && supabase test db, targeted tests + the mutation checks named in the plan for S0b. Paste the Rule 3/4 output and mutation results in the PR body.
Forbidden: no master merge, no deploy, no production, no supabase link/db push. Stop after opening the PR.
```

#### S1 #4: Public content pages
```
/dev 4

Feature SW-01, stream S1: public content pages (home and wave hero, About, Workshops, Events 2023–25, Teams & Seasons, Contact layout, Privacy notice) in MDX.
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S1" exactly, under §0. Design refs: §3, §3.6. Source copy: the owner's file SEAWAVES WEBSITE IDEAS.docx (tighten it, fix typos, keep the meaning; mark <!-- COPY: pending owner approval -->).

Precondition: S0a #2 and S0b #3 are MERGED into integrate/sw-r1. If not, STOP.
Branch: feat/4-s1-content, OFF integrate/sw-r1 after the Rule 3b check. PR INTO integrate/sw-r1, never master.
Model: Opus (ui-craft visual loop + copy tightening = design judgment).

Traps:
- No person names or identifiable faces anywhere.
- Don't edit app/layout.tsx, Nav, Footer or lib/** (S0a owns them).
- The Contact page imports components/InquiryForm.tsx, which S4 owns. Create only a minimal stub if it's missing, and note it in the PR body.
- Respect prefers-reduced-motion in the wave SVG.

UI: invoke the ui-craft skill in BUILD mode (persona Parent). Follow plan §0 rule 9 and the S1 "UI" block: five-second test on Home, one primary CTA per page, tokens + components/ui only. Run the visual loop (npm run shots) on every public route until no CRITICAL/HIGH is left, then the ui-ux-pro-max checklist. Before/after screenshots in the PR body.
Tests: targeted tests + the mutation checks named in the plan for S1 (Playwright smoke, axe, local Lighthouse ≥90 on Home), plus lint, typecheck and build.
Forbidden: no master merge, no deploy, no production. Stop after opening the PR.
```

#### S2 #5: Admin sign-in and programs
```
/dev 5

Feature SW-08 + SW-02, stream S2: admin magic-link login, auth callback, programs list/create/edit/status, coaches editor, cover upload, stub dashboard page.
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S2" exactly, under §0. Design refs: §3.2 (saveProgram, setStatus, uploadCover), §3.4, §6.

Precondition: S0a #2 and S0b #3 MERGED into integrate/sw-r1, else STOP.
Branch: feat/5-s2-admin-programs, OFF integrate/sw-r1 after the Rule 3b check. PR INTO integrate/sw-r1, never master.
Model: Opus (auth/admin, security-sensitive).

Traps:
- Every server action calls requireAdmin() first.
- Unauthorized → 404, not 403.
- Cover uploads: jpg/png/webp only, ≤5 MB.
- audit() every write.
- revalidatePath('/programs') after saves.
- Coach names go only in program_coaches, never a programs column.
- Schema changes need a NEW migration 0002_*.sql; never edit 0001.
- Don't edit the admin layout or AdminNav (S0a owns them).

UI: invoke the ui-craft skill in BUILD mode (persona Admin). Follow plan §0 rule 9 and the S2 "UI" block: grouped program form, designed empty state, confirmed Archive via the shared Dialog. Visual loop on /admin/login and /admin/programs/** until no CRITICAL/HIGH is left, then ui-ux-pro-max. Screenshots in the PR body.
Tests: targeted tests + the mutation checks named in the plan for S2, plus lint, typecheck and build.
Forbidden: no master merge, no deploy, no production. Stop after opening the PR.
```

#### S3 #6: Public programs and Facebook previews
```
/dev 6

Feature SW-03, stream S3: lib/public/programs.ts (PublicProgram DTO, personal-data-gated reads), /programs list, /programs/[slug] SSR force-dynamic with OG/Twitter tags, Enroll CTA states, share button.
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S3" exactly, under §0. Design refs: §1 (principles), §3.1, §3.3.

Precondition: S0a #2 and S0b #3 MERGED into integrate/sw-r1, else STOP.
Branch: feat/6-s3-public-programs, OFF integrate/sw-r1 after the Rule 3b check. PR INTO integrate/sw-r1, never master.
Model: Opus (public personal-data path).

Traps:
- Query program_coaches ONLY when pii_names is true.
- Build DTOs field by field (no ...row).
- No lib/db imports under app/programs/** (lint guard).
- export const dynamic = 'force-dynamic' on the program pages.
- OG tags must never contain personal data unless the switch is on.
- Draft and archived programs → 404.
- Don't edit S4's enroll/** routes.

UI: invoke the ui-craft skill in BUILD mode (persona Parent arriving from Facebook on a phone). Follow plan §0 rule 9 and the S3 "UI" block: Enroll now visible at 390px, distinct open/closed/full/deadline states, empty state on /programs. Visual loop on each state until no CRITICAL/HIGH is left, then ui-ux-pro-max. Screenshots in the PR body.
Tests: targeted tests + the mutation checks named in the plan for S3 (including deleting the pii_names check → tests fail), plus lint, typecheck and build.
Forbidden: no master merge, no deploy, no production. Stop after opening the PR.
```

#### S4 #7: Enrollment and inquiry
```
/dev 7

Feature SW-04 + SW-05, stream S4: enrollment form + enrollAction via the enroll() function (honeypot, rate limit, consent, emails, error mapping) and InquiryForm + inquireAction.
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S4" exactly, under §0. Design refs: §2.2, §3.2, §3.5, §6.

Precondition: S0a #2 and S0b #3 MERGED into integrate/sw-r1, else STOP.
Branch: feat/7-s4-enroll-inquiry, OFF integrate/sw-r1 after the Rule 3b check. PR INTO integrate/sw-r1, never master.
Model: Opus (personal-data intake, abuse controls).

Traps:
- Store first, email second; an email failure sets notify_error but never fails the enrollment.
- Medical notes are never put in emails (yes/no flag only).
- Never console.log personal fields.
- Parent emails are gated by PARENT_EMAILS_ENABLED.
- Map ENROLL_CLOSED and unique_violation to the PRD messages.
- Own components/InquiryForm.tsx (replace any S1 stub). Don't edit the S1 Contact page beyond importing the form.

UI: invoke the ui-craft skill in BUILD mode (persona Parent on a phone). Follow plan §0 rule 9 and the S4 "UI" block: enrollment in ≤3 minutes, grouped fields, mobile input types + autocomplete, visible labels, aria-live errors, loading Submit, clear done pages. Visual loop on the empty/error/submitting/done states until no CRITICAL/HIGH is left, then ui-ux-pro-max. Screenshots in the PR body.
Tests: targeted tests + the mutation checks named in the plan for S4, plus lint, typecheck and build.
Forbidden: no master merge, no deploy, no production, no real emails to real addresses in tests (mock Resend). Stop after opening the PR.
```

#### S5 #8: Admin data, CSV, dashboard counts, switches, audit
```
/dev 8

Feature SW-06 + SW-07 (admin side), stream S5: admin enrollments/inquiries lists, status changes, mark contacted, CSV export with formula escaping, DashboardCounts component, privacy switch page with audit, audit log view.
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S5" exactly, under §0. Design refs: §3.2, §6.

Precondition: S0a #2 and S0b #3 MERGED into integrate/sw-r1, else STOP.
Branch: feat/8-s5-admin-data, OFF integrate/sw-r1 after the Rule 3b check. PR INTO integrate/sw-r1, never master.
Model: Opus (personal-data export, admin authorization).

Traps:
- requireAdmin() on every action AND on the CSV route.
- Audit every switch change (old/new values), status change, delete and export.
- Escape = + - @ at the start of CSV cells.
- Don't edit app/admin/(guarded)/page.tsx (S2 owns it). Export DashboardCounts and request wiring in the PR body.

UI: invoke the ui-craft skill in BUILD mode (persona Admin, then Committee). Follow plan §0 rule 9 and the S5 "UI" block: designed list states, confirmed deletes, plain-language privacy switches with confirm-on-ON, ≤3 dashboard tiles. Visual loop on every admin data route until no CRITICAL/HIGH is left, then ui-ux-pro-max. Screenshots in the PR body.
Tests: targeted tests + the mutation checks named in the plan for S5, plus lint, typecheck and build.
Forbidden: no master merge, no deploy, no production. Stop after opening the PR.
```

#### S6 #9: Personal-data leak gate
```
/dev 9

Feature SW-07 (verification), stream S6: Playwright personal-data leak gate over every public route (HTML, head, RSC/__next_f payload) for ZZLEAK_ values, a per-switch on/off check including the no-caching check, cross-stream mutation checks, and docs/release-checklist.md.
Repo theepangnani/seawaves. Implement docs/seawaves-website-impl-plan.md §2 "S6" exactly, under §0. Design refs: §5, §6.

Precondition: S1 #4, S3 #6 and S4 #7 MERGED into integrate/sw-r1 (and S5 #8 before running the CSV mutation check), else STOP.
Branch: feat/9-s6-pii-leak-gate, OFF integrate/sw-r1 after the Rule 3b check. PR INTO integrate/sw-r1, never master.
Model: Opus (regression-test design: it must fail if the fix is reverted).

Traps:
- Mutation checks are run locally and then REVERTED. Never commit a mutated file.
- Record each check's result (fails as expected: yes/no) in the PR body.
- Only add files under tests/e2e/** and docs/release-checklist.md.

Tests: run the leak gate + the mutation checks named in the plan (S3 pii_names, S0b capacity/FOR UPDATE, S5 CSV requireAdmin), plus lint and typecheck.
Forbidden: no master merge, no deploy, no production. Stop after opening the PR.
```

#### Integration
```
Integrate Seawaves Release 1 (epic #1) in repo theepangnani/seawaves. Follow docs/seawaves-website-impl-plan.md §3 exactly.

1. Rule 3b local-ahead check on integrate/sw-r1. On any mismatch, STOP and report.
2. Confirm PRs for #2–#9 are all MERGED into integrate/sw-r1 (gh pr list --base integrate/sw-r1 --state all). If any is open, STOP and list them.
3. In an isolated worktree on integrate/sw-r1: apply the shared-file requests from stream PR bodies (e.g. wire DashboardCounts into the admin dashboard; resolve the lockfile) on a branch integrate-fixes/sw-r1 → PR into integrate/sw-r1 → STOP for my "merge".
4. Release gate on integrate/sw-r1: npm ci, lint, typecheck, build, unit tests, supabase db reset + supabase test db, test:e2e (this repo's own suites; this is the release gate the plan names).
5. Invoke the ui-craft skill in ASSESS then REVIEW mode across the whole R1 UI: screenshot every public and admin route (npm run shots, 390 + 1280, light), check cross-stream consistency (shared components, tokens only, same words and behaviour, merge duplicate components/ui/*), and run the ui-ux-pro-max checklist. Fix CRITICAL/HIGH findings via PRs into integrate/sw-r1 → STOP for my "merge" on each. Attach the before/after screenshot set to the master PR.
5b. /pr-review pass 1 (Sonnet) and pass 2 (Opus) on the integrate/sw-r1 → master diff. Fix findings via PRs into integrate/sw-r1.
6. Rule 3 file-lock check + Rule 4 master-overlap check; open ONE PR integrate/sw-r1 → master with both outputs, "targeted runs only (no full suite, per user)" plus the release-gate results, and links to #1–#9.
7. STOP. Give me the PR URL and summary. Do NOT merge. Wait for me to say "merge".
Model: Opus (orchestration; cross-stream invariants).
Forbidden: no master merge without my explicit "merge", no deploy, no production.
```

#### Deploy (only after the master merge AND my explicit deploy approval)
```
Deploy Seawaves Release 1 to production. I have explicitly approved this deploy. Follow docs/seawaves-website-impl-plan.md §4.
(Do NOT use the /deploy skill: it's for a different project.)

1. Confirm the integration PR is merged to master and that master @ <sha> is what you'll deploy. If not, STOP.
2. Confirm with me that the Hostinger test copy passed, that automatic deployment and pull request previews are off, and that all env vars from design §4 are set in Hostinger for the live Supabase project (names only; never print values). If anything is missing, STOP and list it.
3. STOP and show me: the migration list for `supabase db push` against the production project ref. Wait for my "go".
4. supabase link --project-ref <prod>; supabase db push (migrations only, NO seed).
5. Ask me to choose Redeploy in Hostinger (branch master). Follow the build log with me to completion and report the URL.
6. Run docs/release-checklist.md:
   - page-source check with all switches off;
   - Facebook Sharing Debugger on one real program;
   - one test enrollment and one test inquiry, confirm committee emails, then delete the test rows via admin.
   Report pass/fail per item.
7. If any check fails: do NOT redeploy. Diagnose, report, and wait for me (global Deployment rule 2). Rollback = Deployments → Roll back in Hostinger, only with my approval.
Model: Opus.
STOP after reporting. Domain/DNS switch-over and sharing on Facebook are founder actions.
```

#### Test walk-through (read-only)
```
Read-only acceptance walk-through of Seawaves Release 1 against <production URL or local build>. Do NOT change code, data, settings or switches; do NOT deploy.
Using docs/seawaves-website-prd.md acceptance criteria SW-01…SW-08:
1. Visit every public route on a 360px viewport and desktop. Note broken links, console errors and missing content.
2. View the page source of every public page and program page. Confirm no names, ages, phones, emails, jersey numbers or ZZLEAK_ values appear.
3. Check the OG tags on one open program; check closed/full program states.
4. Confirm /admin, /admin/programs and /api/admin/enrollments.csv return 404 when signed out.
5. Run Lighthouse mobile on Home and one program page.
6. Invoke the ui-craft skill in REVIEW mode (read-only: report only, no fixes): screenshots at 390 + 1280 (local/preview only; for production use manual browser screenshots, no automated runs against prod forms), the five rules, simplicity tests and the ui-ux-pro-max checklist, with findings ranked CRITICAL/HIGH/MEDIUM/LOW.
Report a pass/fail table per acceptance criterion plus the ui-craft findings, with evidence. Model: Opus (the ui-craft review needs design judgment).
```
