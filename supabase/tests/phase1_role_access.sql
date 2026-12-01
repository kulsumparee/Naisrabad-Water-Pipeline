-- Phase 1 access tests.
-- Replace the UUIDs after creating one user per role, then run each block.
-- Expected: anonymous sees nothing; each role sees only what RLS allows.

-- A. Anonymous / public role
SET ROLE anon;
SELECT count(*) AS profiles_visible FROM public.profiles;
-- Expect: 0 or permission denied.
SELECT count(*) AS audit_visible FROM public.audit_logs;
-- Expect: 0 or permission denied.
RESET ROLE;

-- B. As the signed-in user (run in SQL editor with "Impersonate" in the dashboard,
-- or by setting the JWT claims below).
-- SET request.jwt.claim.sub = '<user-uuid>';
-- SET request.jwt.claim.role = 'authenticated';
-- SET ROLE authenticated;

-- Super Admin
-- Expect: all staff profiles, own profile, audit logs.
-- SELECT email, role FROM public.profiles ORDER BY role;
-- SELECT action FROM public.audit_logs LIMIT 5;

-- Committee
-- Expect: own profile. No staff list. No audit logs.
-- SELECT email, role FROM public.profiles;
-- SELECT count(*) FROM public.audit_logs;

-- Cashier
-- Expect: own profile only. No CNIC column exists in Phase 1.
-- SELECT * FROM public.profiles;

-- Member
-- Expect: own profile only. /admin routes are blocked in the app.

-- C. Users cannot change their own role.
-- UPDATE public.profiles SET role = 'super_admin' WHERE id = auth.uid();
-- Expect: fail.

-- D. Last Super Admin cannot be deactivated.
-- UPDATE public.profiles SET is_active = false WHERE role = 'super_admin' AND is_active;
-- Expect: fail when only one active Super Admin remains.
