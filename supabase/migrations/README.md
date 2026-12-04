# Database migrations

SQL files in this folder are **not applied automatically**. Review and run them in the Supabase SQL editor.

## Phase 1

1. In the Supabase dashboard, disable public sign-ups:
   Authentication → Providers → Email → uncheck “Enable sign ups”.
2. Run `20251201_phase1_auth_security.sql`.
3. Run `20251201_phase1_auth_security.verify.sql` and confirm the expected results.
4. Authentication → Users → Add user (email and a temporary password). Do not use public registration.
5. In the SQL editor, as the `postgres` role:

```sql
SELECT private.bootstrap_first_super_admin('super-admin@example.com', 'Nasirabad Super Admin');
```

6. Sign in to the app and change the temporary password when prompted.
7. Deploy Edge Functions (JavaScript entrypoints are set in `supabase/config.toml`):

```bash
supabase functions deploy --use-api
```

8. Authentication → URL configuration: add `http://127.0.0.1:3847/reset-password` and the Vercel production URL `/reset-password`.

Rollback: `20251201_phase1_auth_security.rollback.sql`. This deletes profiles and audit logs.

## Phase 2

1. Apply Phase 1 first.
2. Run `20251201_phase2_areas_members_connections.sql`.
3. Run `20251201_phase2_areas_members_connections.verify.sql`.
4. Deploy functions, including `register-member` and `set-member-status`.

Rollback: `20251201_phase2_areas_members_connections.rollback.sql`.

## Phase 3

1. Apply Phase 2 first.
2. Run `20251201_phase3_billing_payments.sql`.
3. Run `20251201_phase3_billing_payments.verify.sql`.
4. Save the committee fee structure before generating bills. Do not hardcode amounts.

Rollback: `20251201_phase3_billing_payments.rollback.sql`.

## Phase 4

1. Apply Phase 3 first.
2. Run `20251201_phase4_schedules_announcements.sql`.
3. Run `20251201_phase4_schedules_announcements.verify.sql`.
4. Create weekly water times per village area, then publish announcements. Members only see their area and published in-date notices.

Rollback: `20251201_phase4_schedules_announcements.rollback.sql`.

## Phase 5

1. Apply Phase 4 first.
2. Run `20251201_phase5_member_portal.sql`.
3. Run `20251201_phase5_member_portal.verify.sql`.
4. Members with a portal login see household details and get notices for bills, receipts and connection status changes. CNIC stays off the member portal.

Rollback: `20251201_phase5_member_portal.rollback.sql`.

## Phase 6

1. Apply Phase 5 first.
2. Run `20251201_phase6_complaints_maintenance.sql`.
3. Run `20251201_phase6_complaints_maintenance.verify.sql`.
4. Members submit complaints. Committee staff update tickets and log maintenance. Reports use stored bills and payments only.

Rollback: `20251201_phase6_complaints_maintenance.rollback.sql`.

## Phase 7

1. Apply Phase 6 first.
2. Run `20251201_phase7_hardening.sql`.
3. Run `20251201_phase7_hardening.verify.sql`. All four queries should return zero rows.
4. Redeploy Edge Functions so CORS and reset redirects stay limited to this site.

Rollback: `20251201_phase7_hardening.rollback.sql`.

## Monthly fee tracking

1. Apply Phase 7 first.
2. Run `20251202_monthly_fee_tracking.sql`. This only extends `record_bill_payment` with an optional payment date. It does not add fee tables or seed amounts.
3. Run `20251202_monthly_fee_tracking.verify.sql`.

Rollback: `20251202_monthly_fee_tracking.rollback.sql`.

## Generate bills parameter names

Run `20251202_fix_generate_monthly_bills.sql` after monthly fee tracking. This renames `generate_monthly_bills` arguments to `target_year` and `target_month` so they do not clash with `bills.period_year`.

## Restrict overdue refresh

Run `20251203_restrict_refresh_overdue_bills.sql` so only staff can apply late fees. Members can no longer run this for the whole village.

## Collect several months at once

Run `20251203_collect_member_months.sql`. On Unpaid, staff tick outstanding months in the table, issue one receipt total, then print it. Missing bills for that household’s active tap are created from the current PKR 100 policy.

## Member Android app (Nasirabad Water)

Adds member payment-proof submissions, staff review, private screenshot storage, push tokens, push delivery and monthly fee reminders. Nothing existing is removed or renamed.

1. Apply `20251203_collect_member_months.sql` first.
2. Run `20251204_member_app.sql`. It enables `pg_net` and `pg_cron`, creates the private `payment-proofs` bucket and schedules a daily reminder check (sends once a month on `reminder_day`, default the 5th, Pakistan time).
3. Run `20251204_member_app.verify.sql` and compare with the expected results in the comments.
4. Deploy the new functions:

```bash
supabase functions deploy member-sign-in enable-member-login send-push --use-api
```

5. Push delivery. Pick a long random value for the shared secret, then:

```bash
supabase secrets set PUSH_WEBHOOK_SECRET=<random value>
# Optional, only if "Enhanced push security" is turned on in your Expo account:
supabase secrets set EXPO_ACCESS_TOKEN=<expo access token>
```

In the SQL editor, store the same secret and your project URL in Vault:

```sql
SELECT vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
SELECT vault.create_secret('<same random value>', 'push_webhook_secret');
```

Until both Vault secrets exist, notifications are still saved and shown in the app; only the phone push is skipped.

6. Give members app access from **Members → Enable app login**. Staff hand over the Member Code and temporary password; the member must choose a new password at first sign-in. **Reset app password** issues a new temporary password.
7. Review proofs from **Payment proofs**. Approving records a normal payment against that month, issues a receipt and notifies the member. Rejecting requires a reason.

Fee reminders can be turned off or moved to another day:

```sql
UPDATE public.member_app_settings SET fee_reminders_enabled = false;
UPDATE public.member_app_settings SET reminder_day = 7;
```

Local test (plain Postgres, no Supabase): create an empty database, run `supabase/tests/member_app/00_local_supabase_stubs.sql`, every migration in order (drop the `CREATE EXTENSION` lines from the member app migration), then `01_submissions_review_reminders.sql`. Every `expect_fail` line should start with `OK`.

Rollback: `20251204_member_app.rollback.sql`.
