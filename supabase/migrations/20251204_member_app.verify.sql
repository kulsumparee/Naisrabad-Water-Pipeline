-- Expect four rows, all with rls_enabled and rls_forced true.
SELECT c.relname, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
FROM pg_class AS c
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('payment_submissions', 'device_push_tokens', 'member_app_settings', 'member_login_attempts')
ORDER BY c.relname;

-- Expect zero rows: members must not insert, update or delete these tables directly.
SELECT table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon', 'authenticated')
  AND table_name IN ('payment_submissions', 'device_push_tokens', 'member_login_attempts')
  AND privilege_type <> 'SELECT';

-- Expect zero rows: nothing new is callable by anon.
SELECT routine_name
FROM information_schema.routine_privileges
WHERE routine_schema = 'public'
  AND grantee = 'anon'
  AND routine_name IN (
    'my_billing_info',
    'submit_payment',
    'register_push_token',
    'unregister_push_token',
    'review_payment_submission'
  );

-- Expect one row with public = false.
SELECT id, public, file_size_limit FROM storage.buckets WHERE id = 'payment-proofs';

-- Expect three rows.
SELECT policyname FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname LIKE 'payment_proofs_%'
ORDER BY policyname;

-- Expect one row.
SELECT jobname, schedule FROM cron.job WHERE jobname = 'nasirabad-fee-reminders';

-- Expect one row (notifications_queue_push).
SELECT tgname FROM pg_trigger WHERE tgname = 'notifications_queue_push';
