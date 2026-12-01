# Nasirabad Water Pipeline Management System

Administrative and member portal for the Nasirabad water pipeline service in Nasirabad, Hunza, Gilgit-Baltistan, Pakistan.

The application is English-only and left-to-right. **Phase 1 is live:** authentication, profiles, roles, row-level security, and staff account Edge Functions.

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
| Areas, members, connections | Placeholder (Phase 2) |
| Billing amounts and due dates | Not hardcoded; wait for committee policy |

Public registration is disabled. Staff accounts are created by Super Admin. Member records will be created by committee staff in Phase 2.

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

## Security

- Frontend uses only the anonymous key.
- Privileged account operations run in Edge Functions.
- RLS is enabled on `profiles` and `audit_logs`.
- Helper functions live in the `private` schema with a locked `search_path`.
- Users cannot change their own role.
- The last active Super Admin cannot be deactivated or demoted.
- Passwords, CNIC numbers and phone numbers are redacted in audit logs.
- Cashiers have no CNIC fields in Phase 1 (those fields are not on profiles).
- Members can only read their own profile.

## Role access (Phase 1)

| Role | Can sign in | Sees |
| --- | --- | --- |
| Super Admin | Yes | Staff workspace, staff accounts, audit logs, settings |
| Committee | Yes | Staff workspace without staff/settings/audit |
| Cashier | Yes | Dashboard, payments and reports placeholders |
| Member | Yes | Member portal only |
| Anonymous | Sign-in only | No tables |

## Project structure

```
src/
  features/auth/     Login, password change, reset
  features/staff/    Staff accounts and audit logs
  lib/supabase.js    Browser client (anon key only)
supabase/
  migrations/        Apply manually
  functions/         Privileged operations
  tests/             Role and anonymous checks
```
