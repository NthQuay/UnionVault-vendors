# UnionVault Vendors

The vendor portal for [Union Vault](https://unionvault.app), served at **https://vendors.unionvault.app**
(GitHub Pages, custom domain via `CNAME`).

Vendors sign in to edit their listing, see clicks from Union Vault and sign-ups from their referral link, and accept
the vendor terms. Union Vault staff use the same site (admin role) to review profile edits and see all vendors.

- No build step: plain HTML, CSS and JavaScript, like the main app.
- Data lives in the **same Supabase project** as the app.
- **Everything portal-specific lives here:** the pages (`index.html`, `css/`, `js/`) and the portal's database
  changes in `supabase/migrations/` (`20261112_vendor_portal.sql`, `20261113_vendor_portal_listing.sql`: listings, photos
  storage bucket, packages & pricing, review queue, terms, portal functions).
- Still in the main repo (`NthQuay/UnionVault`) because the app itself uses them: the click tracker edge function
  `vendor-click`, `20261111_vendor_clicks.sql`, and the shared affiliate tables in `20261110_affiliate_schema.sql`.
  Apply order: 20261110 (main) → 20261111 (main) → 20261112 → 20261113 (this repo).
- `?demo=vendor` / `?demo=admin` shows the portal with sample data, **for signed-in admins only** (checked with `is_admin()`; for anyone else the parameter is ignored and `js/demo.js` is never loaded).
- Only the Supabase *publishable* key is used in the browser; all access is limited by row-level security.

## What the portal does

**Partners (vendors)**
- **Your listing / Sign-ups / Click list:** edit the listing, see referral sign-ups, and see couples who clicked through (first names, wedding date, part of the email before the @). Booked couples can be recorded with service, price, deposit due and deposit paid dates; the list downloads as CSV including those booking columns.
- **Statements:** a quarterly statement for each quarter, with the lines behind it. Referral Commission and Booking Commission are netted into one amount; the payer records the payment (date, reference, optional bank receipt). Due 14 days after issue.
- **Bank details:** both Union Vault and the partner keep bank details on file (Statements tab). Payment reference is `SCxUV-Q#-YYYY` (or `SCxUV-FINAL-YYYY`). Changing existing details emails the other party and shows a 7-day "check before paying" warning. Emails never contain account numbers.
- **Agreement:** sign online (signing details are recorded), download the signed copy as PDF or markdown.

**Union Vault admin** (same site, admin role)
- Overview, Users, Requests, Ledger, Payouts, **Statements** (issue, preview and send, resend, record payments, Union Vault bank details), **Bookings** (all partners' bookings, history, CSV), Agreements (publish markdown agreements), Audit, Export.
- A reminder email goes to the admin address on the 1st of each quarter and again on the 6th if statements are still unissued. Statements are issued and emailed manually.

## Conventions

- Sign convention: an admin sees amounts owed *to Union Vault* as positive; a partner sees amounts owed *to them* as positive.
- A visible version label (`js/config.js`, `version`) sits at the foot of every page. Bump it on each deploy.
- Demo: `?demo=vendor` / `?demo=admin` (admins only) uses `js/demo.js` mocks.
- Tests: `node --test tests/markdown.test.mjs`. Database tests live in the main repo under `supabase/tests/`.
- Statement, bank-change and reminder emails are sent by edge functions (`send-statement`, `bank-change-notify`, `statement-reminder`) in the main repo.

© 2026 NthQuay Pty Ltd. All rights reserved.
