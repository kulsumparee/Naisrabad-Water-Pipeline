-- Phase 5: member household portal extras and event notifications.
-- Apply after Phase 4. Does not change billing amounts or due dates.

BEGIN;

CREATE OR REPLACE FUNCTION private.notify_member(
  target_member uuid,
  title text,
  body text,
  kind text,
  link_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, body, kind, link_path)
  SELECT
    m.user_id,
    title,
    body,
    kind,
    link_path
  FROM public.members AS m
  JOIN public.profiles AS p ON p.id = m.user_id
  WHERE m.id = target_member
    AND m.user_id IS NOT NULL
    AND m.is_active
    AND p.is_active
    AND p.role = 'member'::public.app_role;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_bill()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.notify_member(
    NEW.member_id,
    'New water bill',
    'A bill for '
      || to_char(make_date(NEW.period_year, NEW.period_month, 1), 'FMMonth YYYY')
      || ' has been issued. Open Bills to view the amount.',
    'bill',
    '/member/bills'
  );
  RETURN NEW;
END;
$$;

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

CREATE OR REPLACE FUNCTION private.notify_on_connection_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  title text;
  body text;
BEGIN
  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'applied'::public.connection_status
     AND NEW.status = 'active'::public.connection_status THEN
    title := 'Connection approved';
    body := 'Connection ' || coalesce(NEW.connection_code, '') || ' is now active.';
  ELSIF OLD.status = 'applied'::public.connection_status
     AND NEW.status = 'rejected'::public.connection_status THEN
    title := 'Connection application declined';
    body := 'The committee declined a connection application. Open Connections for the current status.';
  ELSIF NEW.status = 'suspended'::public.connection_status THEN
    title := 'Connection suspended';
    body := 'A water connection on your household was suspended. Open Connections for details.';
  ELSIF NEW.status = 'disconnected'::public.connection_status THEN
    title := 'Connection disconnected';
    body := 'A water connection on your household was disconnected. Open Connections for details.';
  ELSIF NEW.status = 'active'::public.connection_status THEN
    title := 'Connection restored';
    body := 'Connection ' || coalesce(NEW.connection_code, '') || ' is in service again.';
  ELSE
    title := 'Connection updated';
    body := 'The committee updated a water connection on your household.';
  END IF;

  PERFORM private.notify_member(NEW.member_id, title, body, 'connection', '/member/connections');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bills_notify_member ON public.bills;
CREATE TRIGGER bills_notify_member
  AFTER INSERT ON public.bills
  FOR EACH ROW
  EXECUTE FUNCTION private.notify_on_bill();

DROP TRIGGER IF EXISTS receipts_notify_member ON public.receipts;
CREATE TRIGGER receipts_notify_member
  AFTER INSERT ON public.receipts
  FOR EACH ROW
  EXECUTE FUNCTION private.notify_on_receipt();

DROP TRIGGER IF EXISTS connections_notify_member ON public.connections;
CREATE TRIGGER connections_notify_member
  AFTER UPDATE OF status ON public.connections
  FOR EACH ROW
  EXECUTE FUNCTION private.notify_on_connection_status();

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  updated_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  UPDATE public.notifications
  SET read_at = now()
  WHERE user_id = auth.uid()
    AND read_at IS NULL;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

GRANT EXECUTE ON FUNCTION private.notify_member(uuid, text, text, text, text) TO postgres, service_role;
GRANT EXECUTE ON FUNCTION private.notify_on_bill() TO postgres, service_role;
GRANT EXECUTE ON FUNCTION private.notify_on_receipt() TO postgres, service_role;
GRANT EXECUTE ON FUNCTION private.notify_on_connection_status() TO postgres, service_role;

REVOKE ALL ON FUNCTION public.mark_all_notifications_read() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;

COMMIT;
