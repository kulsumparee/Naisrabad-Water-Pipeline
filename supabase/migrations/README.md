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
7. Deploy Edge Functions:

```bash
supabase functions deploy create-account
supabase functions deploy set-account-status
supabase functions deploy set-temporary-password
supabase functions deploy request-password-reset
```

8. Authentication → URL configuration: add `http://127.0.0.1:3847/reset-password` and the Vercel production URL `/reset-password`.

Rollback: `20251201_phase1_auth_security.rollback.sql`. This deletes profiles and audit logs.
