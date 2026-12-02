-- The existing bills table remains the monthly payment record.
-- Expect one public.record_bill_payment signature with collected_on.

SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'record_bill_payment';

-- No extra fee-tracking tables were added.
SELECT c.relname
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN ('monthly_fees', 'member_fee_status', 'fee_months');
