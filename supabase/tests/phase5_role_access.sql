-- Phase 5 access notes.
-- A. Anonymous cannot mark notifications read.
SET ROLE anon;
SELECT public.mark_all_notifications_read();
-- Expect: permission denied.
RESET ROLE;

-- B. Members can read only their household row, bills, receipts and notifications.
-- SELECT count(*) FROM public.members;
-- Expect: one household for the caller.

-- C. CNIC remains hidden from members and cashiers.
-- SELECT cnic_normalized FROM public.member_identity;
-- Expect: zero rows for those roles.

-- D. Bill and receipt inserts notify only members who have an active portal login.
