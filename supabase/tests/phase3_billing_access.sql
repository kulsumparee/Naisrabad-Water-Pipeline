-- Phase 3 access notes.
-- A. Anonymous cannot read bills or payments.
SET ROLE anon;
SELECT count(*) FROM public.bills;
-- Expect: permission denied.
RESET ROLE;

-- B. Bills cannot be generated without a saved policy.
-- SELECT public.generate_monthly_bills(2026, 12);
-- Expect: 'Set residential fee, commercial fee and due day...'

-- C. Cashiers can record payments and read bills, never CNIC.
-- SELECT cnic_normalized FROM public.member_identity;
-- Expect: zero rows.

-- D. Members see only their own bills and receipts.
-- SELECT count(*) FROM public.bills;
-- Expect: only caller_member_id rows.
