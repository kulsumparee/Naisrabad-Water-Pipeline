-- Rollback Phase 3 objects only.

BEGIN;

DROP POLICY IF EXISTS receipts_select_own ON public.receipts;
DROP POLICY IF EXISTS receipts_select_staff ON public.receipts;
DROP POLICY IF EXISTS payments_select_own ON public.payments;
DROP POLICY IF EXISTS payments_select_staff ON public.payments;
DROP POLICY IF EXISTS bills_select_own ON public.bills;
DROP POLICY IF EXISTS bills_select_staff ON public.bills;
DROP POLICY IF EXISTS billing_policies_select_staff ON public.billing_policies;

DROP FUNCTION IF EXISTS public.record_advance_payment(uuid, numeric, public.payment_method, text);
DROP FUNCTION IF EXISTS public.record_bill_payment(uuid, numeric, public.payment_method, text);
DROP FUNCTION IF EXISTS public.refresh_overdue_bills();
DROP FUNCTION IF EXISTS public.generate_monthly_bills(integer, integer);
DROP FUNCTION IF EXISTS public.save_billing_policy(numeric, numeric, integer, numeric, integer, text);

DROP TABLE IF EXISTS public.receipts;
DROP TABLE IF EXISTS public.payments;
DROP TABLE IF EXISTS public.bills;
DROP TABLE IF EXISTS public.receipt_sequences;
DROP TABLE IF EXISTS public.billing_policies;

DROP FUNCTION IF EXISTS private.next_receipt_number(timestamptz);
DROP FUNCTION IF EXISTS private.sync_bill_status();
DROP FUNCTION IF EXISTS private.policy_is_ready(public.billing_policies);

DROP TYPE IF EXISTS public.payment_method;
DROP TYPE IF EXISTS public.payment_kind;
DROP TYPE IF EXISTS public.bill_status;

COMMIT;
