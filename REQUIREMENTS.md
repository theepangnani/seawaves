# Seawaves Academy Website — Requirements Index

This is an index with status for each feature, not a copy of the PRD.

| ID | Summary | Status | Release | Issue |
|---|---|---|---|---|
| SW-01 | Public content pages (story, about, workshops, events, teams & seasons, contact, privacy) | BUILT, not deployed | R1 | #4 |
| SW-02 | Admin creates, edits and changes the status of Programs | BUILT, not deployed | R1 | #5 |
| SW-03 | Public program pages with Facebook previews and an Enroll CTA | BUILT, not deployed | R1 | #6 |
| SW-04 | Enrollment without login (capacity/waitlist, duplicates, age flag), emails | BUILT, not deployed | R1 | #7 |
| SW-05 | Inquiry form → committee email, 24-hour response tracking | BUILT, not deployed | R1 | #7 |
| SW-06 | Admin enrollments and inquiries, CSV export, dashboard counts | BUILT, not deployed | R1 | #8 |
| SW-07 | Site-wide switch per type of personal information (default off; left out on the server), audit log, leak gate | BUILT, not deployed | R1 | #8, #9 |
| SW-08 | Admin magic-link sign-in, admin role checked on the server | BUILT, not deployed | R1 | #5 |
| SW-09 | Parent accounts, "My registrations" | PLANNED | R2 | — |
| SW-10 | Coach accounts (admin-approved), rosters | PLANNED | R2 | — |
| SW-11 | Moderated photo uploads (location data removed, pending queue) | PLANNED | R2 | — |
| SW-12 | Admin media library | PLANNED | R2 | — |

**Epic:** #1 · **Foundations:** #2 (S0a), #3 (S0b)

**Scope boundaries:**
- Release 1 has no payments (fees are offline), no parent or coach accounts, and no public child data.
- Children never get their own accounts.

**Platform privacy invariant:** no personal information is public unless its site-wide switch is on. Identifiable photos of children also need per-child photo consent.

**Hosting:** Hostinger for the website, Supabase for the database, sign-in and photos (#26).

**Docs:** [PRD](docs/seawaves-website-prd.md) · [Design](docs/seawaves-website-design.md) · [Implementation plan](docs/seawaves-website-impl-plan.md)
