-- Phase 6 access notes.
-- A. Anonymous cannot read complaints or maintenance.
SET ROLE anon;
SELECT count(*) FROM public.complaints;
-- Expect: permission denied.
SELECT count(*) FROM public.maintenance_jobs;
-- Expect: permission denied.
RESET ROLE;

-- B. Members see only their own complaints and cannot read maintenance.
-- SELECT count(*) FROM public.complaints;
-- Expect: caller household only.
-- SELECT count(*) FROM public.maintenance_jobs;
-- Expect: permission denied or zero via RLS.

-- C. Cashiers cannot update complaints.
-- SELECT public.update_complaint('00000000-0000-0000-0000-000000000000', 'open', NULL, NULL);
-- Expect: 'Only committee staff can update complaints'

-- D. Reports never select CNIC.
-- SELECT cnic_normalized FROM public.member_identity;
-- Expect: zero rows for cashiers.
