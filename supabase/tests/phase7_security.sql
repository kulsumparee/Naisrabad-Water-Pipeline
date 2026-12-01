-- Phase 7 security checks. Run as postgres after the hardening migration.

-- A. Anonymous cannot read any application table.
SET ROLE anon;
SELECT count(*) FROM public.profiles;
-- Expect: permission denied.
SELECT count(*) FROM public.members;
-- Expect: permission denied.
SELECT count(*) FROM public.bills;
-- Expect: permission denied.
SELECT count(*) FROM public.complaints;
-- Expect: permission denied.
RESET ROLE;

-- B. Anonymous cannot execute public RPCs.
SET ROLE anon;
SELECT public.my_profile();
-- Expect: permission denied.
SELECT public.generate_monthly_bills(2026, 1);
-- Expect: permission denied.
RESET ROLE;

-- C. Cashiers cannot read CNIC.
-- SET ROLE authenticated; -- as a cashier JWT
-- SELECT cnic_normalized FROM public.member_identity;
-- Expect: zero rows.

-- D. Members cannot read other households.
-- SELECT count(*) FROM public.members;
-- Expect: one row for the caller.
