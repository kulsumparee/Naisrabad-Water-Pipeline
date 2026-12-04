-- Rollback for 20251204_member_app.sql.
-- Approved submissions already created normal payments and receipts; those stay.
-- Uploaded screenshots stay in Storage until removed from the dashboard.

BEGIN;

SELECT cron.unschedule('nasirabad-fee-reminders')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nasirabad-fee-reminders');

DROP TRIGGER IF EXISTS notifications_queue_push ON public.notifications;

DROP POLICY IF EXISTS payment_proofs_insert_own ON storage.objects;
DROP POLICY IF EXISTS payment_proofs_select_own ON storage.objects;
DROP POLICY IF EXISTS payment_proofs_select_staff ON storage.objects;

DROP FUNCTION IF EXISTS public.review_payment_submission(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.unregister_push_token(text);
DROP FUNCTION IF EXISTS public.register_push_token(text, text, text);
DROP FUNCTION IF EXISTS public.submit_payment(integer, integer, numeric, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.my_billing_info();
DROP FUNCTION IF EXISTS private.send_fee_reminders();
DROP FUNCTION IF EXISTS private.queue_push_delivery();
DROP FUNCTION IF EXISTS private.payment_method_label(text);
DROP FUNCTION IF EXISTS private.notify_staff(text, text, text, text);

CREATE OR REPLACE FUNCTION private.notify_on_receipt()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.notify_member(
    NEW.member_id,
    'Payment receipt issued',
    'Receipt ' || NEW.receipt_number || ' is ready to view.',
    'payment',
    '/member/receipts'
  );
  RETURN NEW;
END;
$$;

DROP TABLE IF EXISTS public.member_login_attempts;
DROP TABLE IF EXISTS public.member_app_settings;
DROP TABLE IF EXISTS public.device_push_tokens;
DROP TABLE IF EXISTS public.payment_submissions;
DROP TYPE IF EXISTS public.payment_submission_status;

COMMIT;
