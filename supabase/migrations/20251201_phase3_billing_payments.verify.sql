-- Verification queries for Phase 3.

SELECT c.relname, c.relrowsecurity
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'billing_policies',
    'bills',
    'payments',
    'receipts',
    'receipt_sequences'
  )
ORDER BY c.relname;
-- Expect relrowsecurity = true for all.

SELECT grantee, table_name
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name IN ('billing_policies', 'bills', 'payments', 'receipts')
  AND grantee = 'anon';
-- Expect zero rows.

SELECT p.proname, pg_get_functiondef(p.oid) LIKE '%SET search_path%' AS has_search_path
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE p.proname IN (
  'save_billing_policy',
  'generate_monthly_bills',
  'record_bill_payment',
  'record_advance_payment',
  'next_receipt_number'
);
-- Expect has_search_path = true.

SELECT pol.polname, c.relname
FROM pg_policy AS pol
JOIN pg_class AS c ON c.oid = pol.polrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('bills', 'payments', 'receipts')
ORDER BY c.relname, pol.polname;
