# Product Requirements Document: Seawaves Academy Website

**Version**: 1.0
**Date**: 2026-12-23
**Author**: Sarah (Product Owner)
**Quality Score**: 91/100
**Feature ID prefix**: `SW`

---

## Executive Summary

Seawaves Academy is a non-profit youth soccer club in Markham, Ontario, founded in 2023. It runs U9, U13 and U16 rep teams and development groups, plus off-field workshops such as financial literacy and arts and crafts. Today it has no website. Registrations come in by word of mouth, so the club has no credible place to point new families or sponsors.

This project delivers a branded public website that tells the club's story ("like the waves in the sea, we never stop coming") and turns that story into sign-ups. Admins create **Programs** (e.g. "U9 Winter Development 2027"). Each Program gets its own public page that can be shared on Facebook with an **Enroll now** call to action, and parents enroll without needing an account.

Children's personal information is protected by default. Nothing that identifies a person appears publicly unless an admin turns on that specific item with a site-wide switch, and when a switch is off the data is never sent to the browser. Release 1 launches by **Dec 31, 2026**. Parent and coach accounts and photo uploads follow in Release 2 (January 2027).

---

## Problem Statement

**Current situation**
- The club has no web presence. Program announcements happen in chats and on posters.
- Enrollments and inquiries are collected by hand, with no single list.
- The ideas doc asks for player names, photos and videos of minors, but there is no consent or privacy mechanism.

**Proposed solution**
- A public site covering the story, about, workshops, events, teams and seasons, and contact.
- Admin-created Programs with shareable public pages and an enrollment form.
- An inquiry form that notifies the registration committee.
- An admin area with an enrollment list, CSV export and site-wide switches for personal information.
- Release 2 adds accounts for parents and coaches and moderated photo uploads.

**Business impact:** one link per program to post on Facebook, every enrollment captured in one place, a 24-hour inquiry response the club can actually keep, and lower legal and reputational risk around children's data.

---

## Success Metrics

**Primary KPIs (first full season after launch: Winter 2026–27 through Apr 2027)**

| Metric | Target | How it's measured |
|---|---|---|
| Program enrollments through the site | ≥ 50 | Count in the admin registrations list |
| Inquiries through the contact form | ≥ 20 per month | Count in the admin inquiries list |
| Inquiry response time | 100% answered within 24 hours | Committee marks each inquiry "contacted"; the system records the timestamp |
| Personal-information leaks | 0 | No personal field present in the public HTML or API responses while its switch is off (automated test plus a manual page-source check) |

**Validation:** the admin dashboard shows the counts, checked monthly by the site owner. The leak check runs in CI and again before each release.

---

## User Personas

### Primary: Parent (Priya)
- **Role:** parent of a 7–15-year-old in or near Markham.
- **Goals:** find a suitable program from a Facebook post and enroll their child in under 3 minutes on a phone.
- **Pain points:** long sign-up forms, being forced to create an account, not knowing whether anyone received the sign-up.
- **Technical level:** novice to intermediate, mostly on mobile.

### Secondary: Club Admin / Site Owner
- **Role:** maintains the site and runs the club's operations.
- **Goals:** publish a program in under 5 minutes, share it, see who enrolled, export the list for coaches, and control what is public.
- **Technical level:** advanced.

### Secondary: Registration Committee member
- **Role:** volunteer who follows up on inquiries and enrollments.
- **Goals:** get notified at once and contact the family within 24 hours.
- **Technical level:** novice. Works by email.

### Release 2: Coach
- **Role:** coach approved by an admin (vetted, police check).
- **Goals:** see the rosters for their programs and upload session photos for approval.

**Never a user:** children. Players never get their own accounts.

---

## User Stories & Acceptance Criteria

### Story 1 (SW-01): Learn about the club
**As a** parent, **I want to** read who Seawaves is, what it offers and when the seasons run, **so that** I can trust the club with my child.

**Acceptance criteria:**
- [ ] Home page shows the logo, a navy, sky blue and white wave hero, the "waves never stop" story, and links to Programs and Contact.
- [ ] Pages exist for About (background, vision, mission, coaches, volunteers and sponsors), Workshops, Events (2023, 2024 and 2025 sections), Teams and Seasons (U9/U13/U16 rep and development groups; Summer May–Sep, Winter Oct–Apr; "Registration open all year"), and Contact.
- [ ] With every personal-information switch off, no person's name, age, phone, email, jersey number or identifiable photo appears on any page or in the page source.
- [ ] The site works on screens from 360px wide upward and reaches a Lighthouse score of 90 or higher (mobile) for Performance and Accessibility.

### Story 2 (SW-02): Admin creates a program
**As an** admin, **I want to** create, edit, open, close and archive Programs, **so that** each offering has its own page.

**Acceptance criteria:**
- [ ] Program fields:
  - title and URL slug (generated automatically, editable);
  - description (rich text);
  - age group (U9, U13, U16 or Other) and an optional birth-year range;
  - season, start and end dates, schedule text and location;
  - capacity (optional) and enrollment deadline (optional);
  - price shown as text (e.g. "Free", "$120 by e-transfer");
  - cover image;
  - optional coach names;
  - status: Draft, Open, Closed or Archived.
- [ ] Draft and Archived programs are not visible to the public (404 page).
- [ ] Only signed-in admins can create or edit programs; all others get a 404 page, which doesn't reveal that the admin area exists.
- [ ] A cover image that is missing or not an image is rejected with a clear message. Uploads are limited to JPG, PNG or WebP files of 5 MB or less.

### Story 3 (SW-03): Share a program on Facebook
**As an** admin, **I want to** paste a program's link into Facebook and see a rich preview, **so that** parents tap through.

**Acceptance criteria:**
- [ ] Each Open program page is rendered on the server with `og:title`, `og:description`, `og:image` (the cover, at least 1200×630, or the club's default image), `og:url` and `og:type` tags, plus matching Twitter card tags.
- [ ] Facebook's Sharing Debugger shows the correct title, description and image for a production program URL.
- [ ] The page has a prominent **Enroll now** button and a "Share" button with a link to copy.
- [ ] The preview tags never contain personal information. Coach names appear only if the Names switch is on.

### Story 4 (SW-04): Parent enrolls without logging in
**As a** parent, **I want to** enroll my child from the program page without creating an account, **so that** sign-up is fast.

**Acceptance criteria:**
- [ ] Form fields:
  - parent name, email and phone;
  - child first and last name;
  - child date of birth;
  - photo consent: yes or no, per child;
  - medical notes or allergies (optional);
  - emergency contact;
  - agreement to the privacy notice (required).
- [ ] When submitted:
  - the enrollment is stored;
  - the parent sees a confirmation page;
  - the parent gets a confirmation email;
  - the registration committee gets a notification email within 1 minute.
- [ ] **Edge cases:**
  - Program Closed, Archived or past its deadline: the form is hidden and the page shows "Enrollment closed — contact us".
  - Program at capacity: further enrollments are stored with status **Waitlist**, and the page shows "Full — join waitlist".
  - Same child (first name, last name and birth date) enrolling twice in the same program: the second attempt is rejected with "We may already have this enrollment. Contact us to check." (it doesn't confirm outright that a child is enrolled).
  - Child's birth date outside the program's birth-year range: a warning is shown, but enrollment is allowed and flagged for admin review.
- [ ] Bots are blocked by a hidden honeypot field plus a rate limit (5 submissions per IP per 10 minutes). If the email fails to send, the enrollment is still stored and the failure is logged.

### Story 5 (SW-05): Contact / inquiry
**As a** parent, **I want to** send a question with my name, phone and age group of interest, **so that** the committee calls me within 24 hours.

**Acceptance criteria:**
- [ ] Fields: name, phone, age group (U9, U13, U16 or Not sure), and the question.
- [ ] Each inquiry is stored and the committee is emailed. The page confirms "We'll contact you within 24 hours."
- [ ] Admins can mark an inquiry "contacted", and the time it was marked is recorded.

### Story 6 (SW-06): Admin manages enrollments and inquiries
**As an** admin, **I want to** see, filter and export enrollments and inquiries, **so that** coaches get their rosters.

**Acceptance criteria:**
- [ ] Enrollments can be filtered by program and status (Enrolled, Waitlist, Cancelled, Flagged). The admin can change an enrollment's status.
- [ ] CSV export works per program. It is available only to admins and every export is logged.
- [ ] Dashboard counts: enrollments per program, inquiries this month, and the average response time.

### Story 7 (SW-07): Personal-information switches
**As an** admin, **I want** one site-wide switch for each type of personal information, **so that** nothing personal is public unless I choose it.

**Acceptance criteria:**
- [ ] Switches, all **off** by default: **Names**, **Age / date of birth**, **Phone**, **Email**, **Jersey number**, **Identifiable photos and videos**.
- [ ] When a switch is off, the server leaves that field out of every public page and every public API response. Hiding it with CSS does not count.
- [ ] Identifiable photos of a child appear publicly only when the "Identifiable photos" switch is on **and** that child has photo consent recorded. (In Release 1, children's photos are not linked to individual children, so only admin-curated, non-identifiable photos are published.)
- [ ] Every change to a switch is logged with the admin, the time, and the old and new values.
- [ ] An automated test renders every public page and API response with all switches off and fails if any personal value from the seeded test data appears.

### Story 8 (SW-08): Admin sign-in
**As the** site owner, **I want** a secure admin sign-in, **so that** only I can manage the site.

**Acceptance criteria:**
- [ ] Admins sign in by email: a magic link or email plus password, with multi-factor authentication recommended.
- [ ] There is no public sign-up for the admin role. Admins are added by hand in the database or console.
- [ ] Every admin route and API checks the admin role on the server.

### Release 2 stories (planned, not in the Dec 31 scope)
- **SW-09** Parent accounts: after enrolling, a parent gets an emailed link to set a password. Signed in, they see "My registrations" and can update their contact details and photo consent.
- **SW-10** Coach accounts: invited or approved by an admin only. A coach sees the rosters for their assigned programs, showing names but no medical details beyond allergies.
- **SW-11** Photo uploads: parents and coaches upload photos. Location data (EXIF GPS) is removed, and each photo goes to a **Pending** queue for an admin to approve or reject. Nothing is public until approved.
- **SW-12** Admin media library: bulk upload, album per event or season, tagging, and deletion.

---

## Functional Requirements

### Core features (Release 1)

**F1: Public content pages (SW-01)**
- **Content:** the text from the ideas doc, tightened (typos fixed, shortened, meaning kept) and approved by the owner before launch. Content is stored in the repo as Markdown or MDX, so the owner edits it with a pull request.
- **Navigation:** Home · About · Programs · Teams & Seasons · Workshops · Events · Contact.
- **Footer:** the club's registered legal name, "Est. 2023", Markham ON, a privacy notice link, and social links when they exist.

**F2: Programs (SW-02, SW-03)**
- **Flow:** Admin → Programs → New → fill in the fields → Save as Draft → Preview → Publish (status Open) → copy the share link.
- **Public list:** `/programs` lists Open programs, which can be filtered by age group.
- **Program page:** `/programs/[slug]`, rendered on the server.

**F3: Enrollment (SW-04)**
- **Flow:** program page → Enroll now → form → submit → confirmation page and emails.
- **Errors:** form fields are validated in the browser and on the server, and errors are shown next to each field.

**F4: Inquiry (SW-05)**
- **Flow:** Contact page → form → submit → stored, email sent to the committee, confirmation shown.

**F5: Admin area (SW-06, SW-07, SW-08)**
- **Address:** `/admin`, behind the role check.
- **Sections:** Dashboard · Programs · Enrollments · Inquiries · Privacy switches · Audit log.

### Out of scope (Release 1)
- Online payments, refunds and receipts (fees are handled offline).
- Parent and coach accounts, and photo uploads (Release 2).
- Match schedules, standings, league integration.
- Mobile apps.
- Multiple languages.
- Newsletter and email-marketing tools.
- Showing any child's name, age or face publicly.

---

## Technical Constraints

### Performance
- Public pages: Largest Contentful Paint (LCP) of 2.5 s or less on a mid-range phone over 4G. Lighthouse mobile scores of 90 or higher for Performance and Accessibility.
- Enrollment submission: under 1 second at the 95th percentile, not counting email delivery.
- Expected load is small, under 1,000 visits a day, and must fit free hosting tiers.

### Security & Privacy
- **Personal-information switches** are applied where the server fetches and serializes data, never only on the page.
- **Database access:** every table has row-level security policies in the database. Public visitors can only read published programs, and can only add enrollments and inquiries, never read them.
- **Secrets:** the database service key is used only on the server and is never in browser code.
- **Admin role** is checked on the server for every admin route.
- **Forms** are protected by a honeypot field and rate limiting.
- **Media:** uploads are limited by type and size. Release 2 removes location data from photos.
- **Compliance (Ontario / PIPEDA):**
  - a privacy notice that says what is collected, why, how long it's kept and who to contact;
  - a stored record of each consent, with its time and the version of the notice;
  - collect only the data needed;
  - deletion on request (admin can delete an enrollment);
  - medical notes visible to admins only.
- **Audit log:** switch changes, CSV exports and status changes are logged.

### Integration
- **Supabase:** Postgres database, sign-in and file storage.
- **Email:** a transactional email provider (e.g. Resend) for committee notifications and parent confirmations.
- **Facebook:** Open Graph tags only, no API integration. Checked with the Sharing Debugger.
- **Domain and DNS:** a registrar, plus email-authentication records for the sending domain.

### Technology Stack
- Next.js (App Router, server-rendered program pages) with TypeScript, styled with Tailwind CSS.
- Supabase (Postgres with row-level security, sign-in and storage), using the free tier.
- Hosted on Hostinger's managed Node.js hosting (changed from Vercel on 2026-12-24, #26). GitHub repo: private `seawaves`, default branch `master`.
- Browsers: the current versions of Chrome, Safari (iOS and macOS), Edge and Firefox.

---

## MVP Scope & Phasing

### Phase 1: Release 1, live by Dec 31, 2026
- SW-01 Public content pages
- SW-02 Program creation and editing
- SW-03 Public program pages with Facebook previews
- SW-04 Enrollment without login, with emails
- SW-05 Inquiry form
- SW-06 Admin lists, dashboard and CSV export
- SW-07 Personal-information switches and audit log
- SW-08 Admin sign-in

**MVP definition:** an admin can publish a program, share it on Facebook, and receive enrollments, with zero personal information exposed publicly.

### Phase 2: Release 2, January 2027
SW-09 parent accounts · SW-10 coach accounts · SW-11 moderated photo uploads · SW-12 admin media library.

### Future considerations
- Online payments (Stripe) and receipts.
- Season schedules.
- Sponsor tiers.
- Automated waitlist promotion.
- Text-message notifications to the committee.

---

## Risk Assessment

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| Dec 31 deadline slips over the holidays | High | High | Cut scope in this order: the SW-06 dashboard counts, then the share button, then waitlist status. Never cut SW-07 or SW-08. Start content, photos and domain today. |
| Personal information leaks through page source or the API | Medium | High | Fields left out on the server, database access rules, the automated leak test in CI, and a manual page-source check before launch. |
| Content, photos or domain not ready (depends on the owner) | High | Medium | Placeholder text that has been approved, a default image of non-identifiable action shots, and a temporary Hostinger address if DNS is late. |
| Facebook preview cached wrong or blank | Medium | Medium | Server-side preview tags, a 1200×630 image, and re-scraping through the Sharing Debugger after edits. |
| Enrollment spam | Medium | Low | Honeypot field, rate limit, and admin Cancel status. |
| Notification emails land in spam | Medium | Medium | Email-authentication records (SPF, DKIM, DMARC) on the sending domain, and enrollments stored even if the email fails. |
| Free-tier limits | Low | Low | Expected volumes are far below them; monitor the Supabase and Resend dashboards. |

---

## Dependencies & Blockers

**Dependencies (owner: site owner)**
- Register a domain and set up the committee mailbox. Both still open.
- Create the private GitHub repo `seawaves`.
- Create a Supabase project, a Hostinger plan and an email-provider account, and supply their keys (secrets).
- Approve the tightened copy, and choose the launch photos, which must be non-identifiable.
- The club's registered legal name for the footer, and the privacy-notice contact person.

**Known blockers:** none in engineering. The launch date depends on the dependencies above being met by about Dec 29.

---

## Appendix

### Glossary
- **PII:** personally identifiable information. Here: names, age or date of birth, phone, email, jersey number, and identifiable photos or videos.
- **PII switch:** a site-wide admin setting. When off, the server never includes that kind of personal information in public output.
- **Program:** an enrollable offering created by an admin, such as a rep team, a development session or a workshop.
- **OG tags:** Open Graph meta tags that Facebook reads to build link previews.
- **RLS:** row-level security, Postgres rules that limit which rows a role can read or write.

### References
- Ideas doc: `SEAWAVES WEBSITE IDEAS.docx` (kept by the owner, not in this repo)
- Logo: `seawaves new logo with est 2023.png` (kept by the owner, not in this repo)
- Facebook Sharing Debugger: https://developers.facebook.com/tools/debug/

---

*This PRD was created through interactive requirements gathering with quality scoring to ensure comprehensive coverage of business, functional, UX, and technical dimensions.*
