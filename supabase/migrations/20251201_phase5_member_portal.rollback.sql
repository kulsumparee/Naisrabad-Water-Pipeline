BEGIN;

DROP TRIGGER IF EXISTS connections_notify_member ON public.connections;
DROP TRIGGER IF EXISTS receipts_notify_member ON public.receipts;
DROP TRIGGER IF EXISTS bills_notify_member ON public.bills;

DROP FUNCTION IF EXISTS public.mark_all_notifications_read();
DROP FUNCTION IF EXISTS private.notify_on_connection_status();
DROP FUNCTION IF EXISTS private.notify_on_receipt();
DROP FUNCTION IF EXISTS private.notify_on_bill();
DROP FUNCTION IF EXISTS private.notify_member(uuid, text, text, text, text);

COMMIT;
