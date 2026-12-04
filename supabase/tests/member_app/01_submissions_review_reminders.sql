\set ON_ERROR_STOP 1
SET client_min_messages = warning;

-- Seed: one super admin, one cashier, two members (A has an app login, B too).
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-4000-8000-000000000001', 'admin@test'),
  ('00000000-0000-4000-8000-000000000002', 'cashier@test'),
  ('00000000-0000-4000-8000-0000000000a1', 'nwp-m-0001@members.nasirabad.invalid'),
  ('00000000-0000-4000-8000-0000000000b1', 'nwp-m-0002@members.nasirabad.invalid');

SELECT set_config('request.jwt.claim.role', 'service_role', false);
INSERT INTO public.profiles (id, email, full_name, role, must_change_password) VALUES
  ('00000000-0000-4000-8000-000000000001', 'admin@test', 'Admin One', 'super_admin', false),
  ('00000000-0000-4000-8000-000000000002', 'cashier@test', 'Cashier One', 'cashier', false),
  ('00000000-0000-4000-8000-0000000000a1', 'nwp-m-0001@members.nasirabad.invalid', 'Member A', 'member', false),
  ('00000000-0000-4000-8000-0000000000b1', 'nwp-m-0002@members.nasirabad.invalid', 'Member B', 'member', false);
SELECT set_config('request.jwt.claim.role', '', false);

INSERT INTO public.areas (id, name) VALUES ('00000000-0000-4000-8000-00000000aaaa', 'Upper Mohalla');
INSERT INTO public.members (id, user_id, full_name, phone, address, area_id) VALUES
  ('10000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 'Member A', '03001234567', 'House 1, Upper Mohalla', '00000000-0000-4000-8000-00000000aaaa'),
  ('10000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000b1', 'Member B', '03001234568', 'House 2, Upper Mohalla', '00000000-0000-4000-8000-00000000aaaa');
INSERT INTO public.connections (id, member_id, category, area_id, created_at) VALUES
  ('20000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000a1', 'residential', '00000000-0000-4000-8000-00000000aaaa', '2026-01-01'),
  ('20000000-0000-4000-8000-0000000000b1', '10000000-0000-4000-8000-0000000000b1', 'commercial', '00000000-0000-4000-8000-00000000aaaa', '2026-01-01');
UPDATE public.connections SET status = 'active', connection_code = 'NWP-C-' || right(id::text, 4);
INSERT INTO public.billing_policies (residential_fee, commercial_fee, due_day) VALUES (100, 100, 10);

SELECT member_code FROM public.members ORDER BY member_code;

-- Existing bill for October 2026 for member A.
INSERT INTO public.bills (id, connection_id, member_id, period_year, period_month, category, amount_due, due_date)
VALUES ('30000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-0000000000a1',
        '10000000-0000-4000-8000-0000000000a1', 2026, 10, 'residential', 100, '2026-10-10');

INSERT INTO vault.decrypted_secrets VALUES ('project_url', 'https://example.supabase.co'), ('push_webhook_secret', 's3cret');

-- ===== As member A =====
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);

SELECT public.register_push_token('ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]', 'android', 'Pixel');

SELECT public.my_billing_info() AS billing_info;

-- Upload into own folder: allowed.
INSERT INTO storage.objects (bucket_id, name, owner, owner_id)
VALUES ('payment-proofs', '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000001.jpg',
        '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1');
INSERT INTO storage.objects (bucket_id, name, owner, owner_id)
VALUES ('payment-proofs', '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000002.jpg',
        '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1');
INSERT INTO storage.objects (bucket_id, name, owner, owner_id)
VALUES ('payment-proofs', '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000003.jpg',
        '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1');

-- Partial payment of 60 on October.
SELECT public.submit_payment(2026, 10, 60, 'jazzcash', 'TXN12345', '03001234567', 'Half now',
  '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000001.jpg') AS submit_oct;

-- November has no bill yet: the submission creates it.
SELECT public.submit_payment(2026, 11, 100, 'cash', NULL, NULL, NULL,
  '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000002.jpg') AS submit_nov;
COMMIT;

-- Expected failures, each in its own transaction.
CREATE OR REPLACE FUNCTION pg_temp.expect_fail(label text, stmt text, who uuid) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', who::text, true);
  EXECUTE 'SET LOCAL role authenticated';
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    EXECUTE 'RESET role';
    RETURN 'OK   ' || label || ' -> ' || SQLERRM;
  END;
  EXECUTE 'RESET role';
  RETURN 'FAIL ' || label || ' succeeded but should not';
END;
$$;

SELECT pg_temp.expect_fail('second pending for same month',
  $$SELECT public.submit_payment(2026, 10, 10, 'easypaisa', 'TXN99999', NULL, NULL,
    '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000003.jpg')$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('amount above balance',
  $$SELECT public.submit_payment(2026, 9, 500, 'easypaisa', 'TXN99999', NULL, NULL,
    '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000003.jpg')$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('future month',
  $$SELECT public.submit_payment(2027, 6, 100, 'cash', NULL, NULL, NULL,
    '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000003.jpg')$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('missing transaction id for JazzCash',
  $$SELECT public.submit_payment(2026, 9, 100, 'jazzcash', NULL, NULL, NULL,
    '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000003.jpg')$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('proof in another member folder',
  $$SELECT public.submit_payment(2026, 9, 100, 'cash', NULL, NULL, NULL,
    '10000000-0000-4000-8000-0000000000b1/40000000-0000-4000-8000-000000000009.jpg')$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('upload into another member folder',
  $$INSERT INTO storage.objects (bucket_id, name, owner_id) VALUES ('payment-proofs',
    '10000000-0000-4000-8000-0000000000b1/40000000-0000-4000-8000-000000000009.jpg', 'x')$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('member inserts submission directly',
  $$INSERT INTO public.payment_submissions (member_id, bill_id, connection_id, period_year, period_month,
    amount, method, proof_path, submitted_by, status) VALUES ('10000000-0000-4000-8000-0000000000a1',
    '30000000-0000-4000-8000-0000000000a1', '20000000-0000-4000-8000-0000000000a1', 2026, 10, 1, 'cash',
    'xxxxxxxxxxxx', '00000000-0000-4000-8000-0000000000a1', 'approved')$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('member approves own payment directly',
  $$UPDATE public.payment_submissions SET status = 'approved'$$,
  '00000000-0000-4000-8000-0000000000a1');
SELECT pg_temp.expect_fail('member calls review function',
  $$SELECT public.review_payment_submission((SELECT id FROM public.payment_submissions LIMIT 1), true, NULL)$$,
  '00000000-0000-4000-8000-0000000000a1');

-- Direct UPDATE as a member silently matches no rows without UPDATE grant -> permission denied above.

-- Member B sees none of A's submissions, bills or proofs.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000b1', true);
SELECT 'member B visible submissions' AS check, count(*) FROM public.payment_submissions;
SELECT 'member B visible bills' AS check, count(*) FROM public.bills;
SELECT 'member B visible proofs' AS check, count(*) FROM storage.objects;
COMMIT;

-- Member A sees own data.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
SELECT 'member A visible submissions' AS check, count(*) FROM public.payment_submissions;
SELECT 'member A visible proofs' AS check, count(*) FROM storage.objects;
COMMIT;

-- ===== As cashier: reject without reason fails, reject October with reason, approve November =====
SELECT pg_temp.expect_fail('reject without reason',
  $$SELECT public.review_payment_submission((SELECT id FROM public.payment_submissions WHERE period_month = 10), false, '')$$,
  '00000000-0000-4000-8000-000000000002');

BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
SELECT 'cashier visible proofs' AS check, count(*) FROM storage.objects;
SELECT public.review_payment_submission(
  (SELECT id FROM public.payment_submissions WHERE period_month = 10), false, 'Transaction ID not found') AS rejected;
SELECT public.review_payment_submission(
  (SELECT id FROM public.payment_submissions WHERE period_month = 11), true, NULL) AS approved;
COMMIT;

SELECT pg_temp.expect_fail('review twice',
  $$SELECT public.review_payment_submission((SELECT id FROM public.payment_submissions WHERE period_month = 11), true, NULL)$$,
  '00000000-0000-4000-8000-000000000002');

-- After rejection, member A can resubmit October.
BEGIN;
SET LOCAL role authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
SELECT public.submit_payment(2026, 10, 100, 'bank_transfer', 'IBFT7788', NULL, NULL,
  '10000000-0000-4000-8000-0000000000a1/40000000-0000-4000-8000-000000000003.jpg') AS resubmit_oct;
COMMIT;

\echo '--- final state ---'
SELECT period_year, period_month, amount_due, amount_paid, status FROM public.bills ORDER BY member_id, period_month;
SELECT period_month, amount, method, status, rejection_reason, payment_id IS NOT NULL AS has_payment FROM public.payment_submissions ORDER BY submitted_at;
SELECT p.amount, p.method, p.notes, r.receipt_number FROM public.payments p JOIN public.receipts r ON r.payment_id = p.id;
SELECT u.email, n.kind, n.title, left(n.body, 90) AS body FROM public.notifications n JOIN public.profiles u ON u.id = n.user_id ORDER BY n.created_at, u.email;
SELECT 'push requests queued' AS check, count(*), max(headers->>'x-push-secret') AS secret FROM net.requests;
SELECT action, entity_type FROM public.audit_logs ORDER BY created_at;

-- Fee reminders run only on reminder_day; force today's day.
UPDATE public.member_app_settings SET reminder_day = extract(day FROM (now() AT TIME ZONE 'Asia/Karachi'))::smallint
WHERE extract(day FROM (now() AT TIME ZONE 'Asia/Karachi')) <= 28;
SELECT 'reminders sent' AS check, private.send_fee_reminders();
SELECT 'reminders second run (deduped)' AS check, private.send_fee_reminders();
SELECT u.email, n.body FROM public.notifications n JOIN public.profiles u ON u.id = n.user_id WHERE n.kind = 'fee_reminder';
