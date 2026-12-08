BEGIN;

SELECT cron.unschedule('nasirabad-fee-reminders')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'nasirabad-fee-reminders');

DROP TRIGGER IF EXISTS notifications_queue_push ON public.notifications;
DROP TRIGGER IF EXISTS payment_submissions_notify_member ON public.payment_submissions;

DROP FUNCTION IF EXISTS private.send_fee_reminders();
DROP FUNCTION IF EXISTS private.queue_push_delivery();
DROP FUNCTION IF EXISTS private.notify_member_payment_submitted();
DROP FUNCTION IF EXISTS public.unregister_push_token(text);
DROP FUNCTION IF EXISTS public.register_push_token(text, text, text);
DROP FUNCTION IF EXISTS public.my_billing_info();

DROP TABLE IF EXISTS public.device_push_tokens;
DROP TABLE IF EXISTS public.member_login_attempts;

COMMIT;
