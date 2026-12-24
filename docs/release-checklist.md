# Release checklist

Run it on production after every deploy, and before the first link is shared on Facebook. Write pass or fail next to each item. If one fails, don't share the site and don't redeploy: find the cause first.

`SITE` is the public address, for example `https://example.org`. Use only made-up names, and an inbox and phone number of your own.

## 0. Hostinger test copy

Once, before the first launch, and again if Hostinger changes something important. Use a **test** Supabase project with made-up data. `SITE` is the temporary address here.

- [ ] The site builds and starts. `/programs` and a program page open, so the server reaches Supabase.
- [ ] **No page is kept in a cache.** Run this twice. Every page says `no-store`, and none says `HIT`:

  ```bash
  for p in / /about /contact /programs /programs/<slug> /programs/<slug>/enroll /admin/login; do
    echo "$p"; curl -sI "SITE$p" | grep -i '^cache-control\|^x-hcdn-cache-status'
  done
  ```

- [ ] **A switch works at once.** Turn **Names** on, open a program with a coach, turn it off, then reload in another browser. The name is gone from the page source.
- [ ] **The form limit counts each visitor.** Send the contact form 6 times within 10 minutes: the sixth is refused. A phone on mobile data can still send. If the phone is refused too, all visitors share one limit.
- [ ] **The limit can't be dodged.** While the computer is refused, send again with the headers `X-Forwarded-For: 1.2.3.4` and `X-Real-IP: 1.2.3.4` added by a browser extension. It is still refused.
- [ ] An enrollment, a cover photo upload, a sign-in link and the committee email all work.
- [ ] Lighthouse (mobile) on Home and a program page: write down the scores and the largest paint.

## 1. Before the deploy

- [ ] CI is green on the commit being deployed, including the leak gate (`tests/e2e/pii-leak.spec.ts`). It checks every public page against a local database. It does not check production, which is what the rest of this list is for.
- [ ] `supabase/seed.sql` was **not** run on production. It creates an admin with a published password.
- [ ] Supabase > Authentication: public sign-ups are **off**, and `SITE/auth/callback` is in the allowed redirect addresses.
- [ ] Supabase > Authentication > SMTP: the club's own email service is set up. Supabase's built-in one sends only a few emails an hour, and only to project members.
- [ ] Nothing sits in front of Hostinger (for example a Cloudflare proxy). The limit on repeated form submissions trusts the visitor address that Hostinger passes on.
- [ ] In Hostinger, automatic deployment and pull request previews are **off**.
- [ ] The Supabase values in Hostinger are the live project's, not the test copy's.
- [ ] In Hostinger, `SITE_URL` is the real `https://` address. Sign-in cookies are limited to secure connections only when it starts with `https:`, and the links in emails and previews are built from it.
- [ ] The privacy page has no `[Placeholder: ...]` left: the club's legal name, how long questions are kept, and the privacy contact.
- [ ] No page says "Photo to come", unless the owner accepts that.

## 2. Personal data in the page source

- [ ] In `/admin/privacy`, all six switches are off.
- [ ] Publish one real program **with a coach name filled in**. Without one, the next check proves nothing.
- [ ] Signed out, open the program page and choose "View page source" (not "Inspect"). Search for the coach's first name, last name, and any phone number or email address of a person. None is there.
- [ ] Do the same on `/programs` and the program's `/enroll` page. Look over the source of Home, About, Workshops, Events, Teams, Contact and Privacy: the only contact details are the club's own.
- [ ] The program page is not kept in a cache. The first command prints `no-store`; run the second one twice, and it never says `HIT`:

  ```bash
  curl -sI SITE/programs/<slug> | grep -i '^cache-control'
  curl -sI SITE/programs/<slug> | grep -i '^x-hcdn-cache-status'
  ```

- [ ] Signed out, `SITE/admin`, `SITE/admin/enrollments` and `SITE/api/admin/enrollments.csv` each answer 404:

  ```bash
  curl -s -o /dev/null -w '%{http_code}\n' SITE/api/admin/enrollments.csv
  ```

- [ ] The database refuses enrollments to the public key. This prints 401, not 200:

  ```bash
  curl -s -o /dev/null -w '%{http_code}\n' '<SUPABASE_URL>/rest/v1/enrollments?select=id' -H 'apikey: <anon key>'
  ```

Turning **Names** on is the owner's decision, with the coaches' agreement. After turning it off again, reload the program page once: the names are gone at once. Search engines and Facebook may keep an older copy for a while.

## 3. Facebook preview

- [ ] Paste the program's address into the [Sharing Debugger](https://developers.facebook.com/tools/debug/) and choose "Scrape Again".
- [ ] Response code 200, no warnings about missing tags.
- [ ] Title, description and picture are the program's own (or the club's default picture), and the address starts with `SITE`, not `localhost` or `hostingersite.com`.
- [ ] No personal name, phone number or email address in the preview.
- [ ] Only then share it. After changing a shared program, scrape it again: Facebook keeps the old preview.

## 4. Admin sign-in and two-factor

The site signs admins in with an emailed link and has no second step of its own in Release 1. Whoever can read the admin's email can sign in, so two-factor has to be on there.

- [ ] Two-factor is on for the admin's **email account**, and for the Supabase, Hostinger, GitHub, Resend and domain registrar accounts.
- [ ] Recovery codes are stored somewhere other than that email account.
- [ ] Sign in from start to finish with the real admin mailbox, **before** opening enrollment. If the link says it was already used, the mail service opened it first to scan it: ask for an exception, or use another mailbox.
- [ ] The `admins` table lists only people who should be there today.
- [ ] A sign-in link works once. Opening the same link again does not sign in.
- [ ] After "Sign out", `/admin` answers 404.

## 5. Email delivery

- [ ] In Resend, the sending domain is verified (SPF and DKIM), and the domain has a DMARC record.
- [ ] Send one test enrollment and one test question from the website. Both committee emails arrive within a few minutes, in the **inbox** and not in spam. Check Gmail and one other provider.
- [ ] In the received email, "Show original" says PASS for SPF, DKIM and DMARC.
- [ ] The enrollment email says only yes or no about medical notes, never the notes.
- [ ] The links in the emails open `SITE`.
- [ ] If `PARENT_EMAILS_ENABLED` is `true`, the parent's confirmation arrives too. If the domain is not verified yet, the setting is `false`, and the site does not promise parents an email.

## 6. Clean up

- [ ] Delete the test enrollment in `/admin/enrollments`. The test question can only be deleted in the Supabase table editor (`inquiries`).
- [ ] All six switches are still off, unless the owner decided otherwise.

## 7. Looking after the site

Not part of a deploy. Do these when they come up.

- **An admin leaves:** in Supabase > Authentication > Users, delete that person. Their admin access goes with them. The audit log and answered questions stay, without their name.
- **A parent asks for deletion:** delete the enrollment in `/admin/enrollments`. A question from the contact page can only be deleted in the Supabase table editor (`inquiries`). Then delete the emails about it from the committee's mailbox, and any list a coach was given.
- **Once a year:** delete enrollments of programs that ended more than 2 years ago, and their emails. The privacy page promises this, and the site does not do it by itself.
