# Nasirabad Water Pipeline Management System

Administrative and member portal for the Nasirabad water pipeline service in Nasirabad, Hunza, Gilgit-Baltistan, Pakistan.

The application is English-only and left-to-right. **Phase 7 is live:** the full system is in production with forced Row Level Security, tightened Edge Function CORS, and a go-live checklist.

Production UI: `https://naisrabad-water-pipeline.vercel.app`

## Current status

| Area | Status |
| --- | --- |
| Vite + React (JavaScript) | Ready |
| Tailwind CSS v4 | Ready |
| Login, password change, password reset | Live |
| Role-based staff and member layouts | Ready |
| Super Admin staff accounts | Live |
| Audit logs | Live |
| Row Level Security | Applied and verified |
| Edge Functions | Deployed |
| Areas, members, connections | Live |
| Billing, payments, receipts | Live (monthly fee is PKR 100) |
| Fee tracking | Live (one paid/unpaid status per billing month) |
| Water schedules, announcements, notifications | Live |
| Member household portal extras | Live |
| Complaints, maintenance, reports | Live |
| Security hardening and go-live checks | Live |

Public registration is disabled. Staff accounts are created by Super Admin. Committee staff register members and connection applications. Cashiers never receive CNIC values.

## Local setup

Requirements: Node.js 20 or later, and npm.

```bash
npm install
cp .env.example .env.local
# Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

The development server listens on `http://127.0.0.1:3847`.

Never put the Supabase service-role key in `.env.local` or any frontend file. Edge Functions use it only on the server.

## Using the live system

Sign in at `https://naisrabad-water-pipeline.vercel.app` with the Super Admin account. Public registration is off.

The staff menu is short on purpose. Village committee and cashiers start on **Home** and tap large boxes.

1. **Staff** — Super Admin creates Committee and Cashier users. They must change the temporary password on first sign-in.
2. **Areas** — add the Nasirabad neighbourhoods that water is distributed to.
3. **Members** — Register member. Required: full name, Pakistani mobile `03XXXXXXXXX`, address, village area, and CNIC. Optional: portal email. Cashiers cannot register members and never see CNIC.
4. **Water taps** — submit a residential or commercial application, then approve or reject it. Approval assigns the village area and issues `NWP-C-0001`.
5. **Fee Management** — this is the only money page. **This month** is for today’s collection. **All dues** lists every member who still owes from any month. Tap **Take payment**, then tick the months they are paying (one month, a few, or the whole year). The total adds up. After the receipt is issued, tap **Print receipt**. Paying January never marks February as paid. Receipts use `R-YYYY-000001`.
6. **Payment Verification** — when a member sends a bank / Easypaisa screenshot from **My bills** on their phone, it appears here with a red count on the menu and the bell. Open the screenshot, then **Approve & issue receipt** or **Reject payment**. Approving marks that month paid.
7. **Water times** and **Notices** — set weekly water times per area, then publish notices. Members see only their area.
8. **Complaints** and **Repairs** — members send `CMP-YYYY-000001` tickets. Committee logs pipeline work as `MNT-YYYY-000001`.

Old addresses for Billing, Payments, Notifications and Reports still open, but they send you to Home or Fees.

## Phase 1 on a new Supabase project

The live project already has this applied. For a fresh project:

1. Disable public sign-ups (Authentication → Sign In / Providers).
2. Run `supabase/migrations/20251201_phase1_auth_security.sql`.
3. Run `supabase/migrations/20251201_phase1_auth_security.verify.sql`.
4. Create the first Auth user (email + temporary password). Do not use public registration.
5. Bootstrap Super Admin (postgres role only):

```sql
SELECT private.bootstrap_first_super_admin('you@example.com', 'Your Name');
```

6. Deploy functions (`supabase functions deploy --use-api`). See `supabase/migrations/README.md`.
7. Sign in and change the temporary password.

Rollback: `supabase/migrations/20251201_phase1_auth_security.rollback.sql`.

## Phase 2 on a new project

1. Apply Phase 1 first.
2. Run `supabase/migrations/20251201_phase2_areas_members_connections.sql`.
3. Run `supabase/migrations/20251201_phase2_areas_members_connections.verify.sql`.
4. Deploy `register-member` and `set-member-status` (`supabase functions deploy --use-api`).
5. Committee staff create village areas, register members, then submit and review connection applications.

Rollback: `supabase/migrations/20251201_phase2_areas_members_connections.rollback.sql`. This deletes areas, members and connections only.

## Phase 3 on a new project

1. Apply Phase 2 first.
2. Run `supabase/migrations/20251201_phase3_billing_payments.sql`.
3. Run `supabase/migrations/20251201_phase3_billing_payments.verify.sql`.
4. Committee or Super Admin saves residential fee, commercial fee and due day (no amounts are shipped in code).
5. Generate a month of bills for active connections, then record collections on Payments. Receipts use `R-YYYY-000001`.

Rollback: `supabase/migrations/20251201_phase3_billing_payments.rollback.sql`.

## Phase 4 on a new project

1. Apply Phase 3 first.
2. Run `supabase/migrations/20251201_phase4_schedules_announcements.sql`.
3. Run `supabase/migrations/20251201_phase4_schedules_announcements.verify.sql`.
4. Committee or Super Admin create weekly distribution times per village area, then publish announcements or interruption notices. Members see only their area’s schedule and published notices.

Rollback: `supabase/migrations/20251201_phase4_schedules_announcements.rollback.sql`.

## Phase 5 on a new project

1. Apply Phase 4 first.
2. Run `supabase/migrations/20251201_phase5_member_portal.sql`.
3. Run `supabase/migrations/20251201_phase5_member_portal.verify.sql`.
4. Members with a portal login can open Household, see outstanding bills and the next water time on Home, and receive notifications when a bill, receipt or connection status is created. CNIC stays off the member portal.

Rollback: `supabase/migrations/20251201_phase5_member_portal.rollback.sql`.

## Phase 6 on a new project

1. Apply Phase 5 first.
2. Run `supabase/migrations/20251201_phase6_complaints_maintenance.sql`.
3. Run `supabase/migrations/20251201_phase6_complaints_maintenance.verify.sql`.
4. Members submit complaints from the portal. Committee or Super Admin update status, assign staff and log maintenance. Reports summarise members, connections, collections and outstanding amounts already stored — they do not invent fees. CNIC is never included.

Rollback: `supabase/migrations/20251201_phase6_complaints_maintenance.rollback.sql`.

## Phase 7 on a new project

1. Apply Phase 6 first.
2. Run `supabase/migrations/20251201_phase7_hardening.sql`.
3. Run `supabase/migrations/20251201_phase7_hardening.verify.sql`. Expect empty result sets (no missing RLS, no anonymous table or function access, no SECURITY DEFINER function without `search_path`).
4. Deploy Edge Functions (`supabase functions deploy --use-api`) so CORS and password-reset redirects stay limited to this site.
5. In the Super Admin **Settings** page, walk through the go-live checklist. In the Supabase dashboard: keep sign-ups off, confirm `/reset-password` redirect URLs, enable backups, and enable leaked-password protection.

Rollback: `supabase/migrations/20251201_phase7_hardening.rollback.sql`. This turns off forced RLS only; it does not reopen anonymous access.

## Monthly fee tracking

Uses the existing `bills` table (one row per connection per month). No duplicate fee tables.

1. Apply `supabase/migrations/20251202_monthly_fee_tracking.sql` so collections can store the payment date.
2. Run `supabase/migrations/20251202_monthly_fee_tracking.verify.sql`.
3. Super Admin, Committee and Cashier open **Fees** from Home. Cashiers still never see CNIC.

Rollback: `supabase/migrations/20251202_monthly_fee_tracking.rollback.sql`.

## Go-live checklist

- [ ] Public registration disabled
- [ ] Service-role key only in Edge Function secrets, never in Vercel `VITE_` variables
- [ ] Auth redirect URLs: production `/reset-password` and `http://127.0.0.1:3847/reset-password`
- [ ] Database backups (PITR or daily) enabled
- [ ] Leaked-password protection enabled (requires a Supabase Pro plan)
- [ ] Super Admin uses a unique password
- [ ] Cashiers cannot open Members, Complaints or Maintenance, and never see CNIC
- [ ] A member login sees only that household

## Security

- Frontend uses only the anonymous key.
- Privileged account operations run in Edge Functions.
- RLS is enabled and forced on every public table.
- Anonymous roles have no table grants and cannot execute application functions.
- Helper functions live in the `private` schema with a locked `search_path`.
- Users cannot change their own role.
- The last active Super Admin cannot be deactivated or demoted.
- Passwords, CNIC numbers and phone numbers are redacted in audit logs.
- Cashiers have no CNIC fields in Phase 1 (those fields are not on profiles).
- Members can only read their own profile.

## Role access

| Role | Can sign in | Sees |
| --- | --- | --- |
| Super Admin | Yes | Home, members, water taps, fees, complaints, areas, water times, notices, repairs, staff, settings |
| Committee | Yes | Same as Super Admin without staff and settings |
| Cashier | Yes | Home and Fee Management only; no CNIC |
| Member | Yes | Home, bills, water times, notices and help (complaints); own household only |
| Anonymous | Sign-in only | No tables |

## Project structure

```
src/
  features/auth/            Login, password change, reset
  features/staff/           Staff accounts, audit logs, settings
  features/members/         Staff member register and member household
  features/schedules/       Weekly water times and member schedule
  features/announcements/   Committee notices and interruptions
  features/notifications/   In-app notices
  lib/supabase.js           Browser client (anon key only)
supabase/
  migrations/        Apply manually
  functions/         Privileged operations
  tests/             Role and anonymous checks
```
