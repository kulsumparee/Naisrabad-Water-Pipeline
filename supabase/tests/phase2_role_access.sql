-- Phase 2 access notes.
-- A. Anonymous cannot read areas, members or connections.
SET ROLE anon;
SELECT count(*) FROM public.areas;
-- Expect: permission denied.
RESET ROLE;

-- B. Cashier may read members and connections but never member_identity.
-- Impersonate a cashier in the SQL editor, then:
-- SELECT cnic_normalized FROM public.member_identity;
-- Expect: zero rows or policy miss.
-- SELECT member_code, full_name, phone FROM public.members;
-- Expect: rows, without a CNIC column.

-- C. Members see only their own member row and connections.
-- SELECT * FROM public.connections;
-- Expect: only rows for private.caller_member_id().

-- D. Direct status updates are blocked.
-- UPDATE public.connections SET status = 'active' WHERE status = 'applied';
-- Expect: fail (use public.review_connection).
