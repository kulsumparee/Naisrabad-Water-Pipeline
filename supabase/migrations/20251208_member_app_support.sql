-- Support for the Nasirabad Water Android member app. Additive only: payment
-- screenshots keep using payment_submissions / submit_payment_proof /
-- review_payment_submission from 20251204_payment_submissions.sql.
--
-- Adds: Member Code sign-in throttling, device push tokens, push delivery for
-- every notification, a "payment submitted" notice for the member, the
-- member-facing fee settings, and monthly fee reminders.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE TABLE public.member_login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_code text NOT NULL CHECK (char_length(member_code) <= 40),
  client_ip text CHECK (client_ip IS NULL OR char_length(client_ip) <= 64),
  succeeded boolean NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX member_login_attempts_code_idx
  ON public.member_login_attempts (member_code, attempted_at DESC);
CREATE INDEX member_login_attempts_ip_idx
  ON public.member_login_attempts (client_ip, attempted_at DESC);

CREATE TABLE public.device_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE CHECK (
    char_length(token) BETWEEN 20 AND 200
    AND (token LIKE 'ExponentPushToken[%]' OR token LIKE 'ExpoPushToken[%]')
  ),
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  device_name text CHECK (device_name IS NULL OR char_length(device_name) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX device_push_tokens_user_idx ON public.device_push_tokens (user_id);

ALTER TABLE public.member_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_login_attempts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens FORCE ROW LEVEL SECURITY;

CREATE POLICY device_push_tokens_select_own
  ON public.device_push_tokens FOR SELECT TO authenticated
  USING (user_id = auth.uid());

REVOKE ALL ON TABLE public.member_login_attempts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.device_push_tokens FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.device_push_tokens TO authenticated;
GRANT ALL ON TABLE public.member_login_attempts TO postgres, service_role;
GRANT ALL ON TABLE public.device_push_tokens TO postgres, service_role;

-- Members cannot read billing_policies; this returns only what their app shows.
CREATE FUNCTION public.my_billing_info()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_member uuid := private.caller_member_id();
  policy public.billing_policies;
  connection public.connections;
BEGIN
  IF auth.uid() IS NULL OR caller_member IS NULL THEN
    RAISE EXCEPTION 'Not a member account';
  END IF;

  SELECT p.* INTO policy FROM public.billing_policies AS p WHERE p.is_active LIMIT 1;

  SELECT c.* INTO connection
  FROM public.connections AS c
  WHERE c.member_id = caller_member
  ORDER BY (c.status = 'active'::public.connection_status) DESC, c.created_at DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'currency', coalesce(policy.currency, 'PKR'),
    'due_day', policy.due_day,
    'monthly_fee', CASE
      WHEN policy.id IS NULL THEN NULL
      WHEN connection.category = 'commercial'::public.connection_category THEN policy.commercial_fee
      ELSE policy.residential_fee
    END
  );
END;
$$;

CREATE FUNCTION public.register_push_token(
  push_token text,
  device_platform text,
  device_label text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.caller_is_active() THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.device_push_tokens (user_id, token, platform, device_name)
  VALUES (
    auth.uid(),
    btrim(push_token),
    device_platform,
    nullif(left(btrim(coalesce(device_label, '')), 120), '')
  )
  ON CONFLICT (token) DO UPDATE
    SET user_id = excluded.user_id,
        platform = excluded.platform,
        device_name = excluded.device_name,
        last_seen_at = now();
END;
$$;

CREATE FUNCTION public.unregister_push_token(push_token text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.device_push_tokens
  WHERE token = btrim(push_token)
    AND user_id = auth.uid();
END;
$$;

CREATE FUNCTION private.notify_member_payment_submitted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.notify_member(
    NEW.member_id,
    'Payment submitted',
    'Your '
      || to_char(make_date(NEW.period_year, NEW.period_month, 1), 'FMMonth YYYY')
      || ' payment of PKR '
      || NEW.amount::numeric(12, 2)::text
      || ' is waiting for committee verification.',
    'payment_submitted',
    '/member/bills'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER payment_submissions_notify_member
  AFTER INSERT ON public.payment_submissions
  FOR EACH ROW
  EXECUTE FUNCTION private.notify_member_payment_submitted();

-- Every new notification asks the send-push Edge Function to deliver it. The URL
-- and shared secret live in Vault as 'project_url' and 'push_webhook_secret';
-- until both exist this does nothing, and a push problem never blocks the insert.
CREATE FUNCTION private.queue_push_delivery()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  base_url text;
  secret text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.device_push_tokens AS t WHERE t.user_id = NEW.user_id) THEN
    RETURN NEW;
  END IF;

  BEGIN
    SELECT s.decrypted_secret INTO base_url FROM vault.decrypted_secrets AS s WHERE s.name = 'project_url';
    SELECT s.decrypted_secret INTO secret FROM vault.decrypted_secrets AS s WHERE s.name = 'push_webhook_secret';
    IF base_url IS NULL OR secret IS NULL THEN
      RETURN NEW;
    END IF;

    PERFORM net.http_post(
      url := rtrim(base_url, '/') || '/functions/v1/send-push',
      body := jsonb_build_object('notification_id', NEW.id),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret),
      timeout_milliseconds := 5000
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Push delivery was not queued: %', SQLERRM;
  END;

  RETURN NEW;
END;
$$;

CREATE TRIGGER notifications_queue_push
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION private.queue_push_delivery();

-- Runs daily; sends at most one reminder per member per month, on the 5th
-- (Pakistan time), to members with an app login who still owe money.
CREATE FUNCTION private.send_fee_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  today date := (now() AT TIME ZONE 'Asia/Karachi')::date;
  month_start date := date_trunc('month', (now() AT TIME ZONE 'Asia/Karachi'))::date;
  sent integer := 0;
BEGIN
  IF extract(day FROM today)::integer <> 5 THEN
    RETURN 0;
  END IF;

  WITH due AS (
    SELECT
      m.user_id,
      count(b.id) AS open_bills,
      coalesce(sum(b.amount_due + b.late_fee - b.amount_paid), 0) AS owed
    FROM public.members AS m
    JOIN public.profiles AS p ON p.id = m.user_id
    JOIN public.bills AS b ON b.member_id = m.id
    WHERE m.is_active
      AND p.is_active
      AND p.role = 'member'::public.app_role
      AND b.status IN ('unpaid'::public.bill_status, 'partial'::public.bill_status, 'overdue'::public.bill_status)
    GROUP BY m.user_id
  )
  INSERT INTO public.notifications (user_id, title, body, kind, link_path)
  SELECT
    d.user_id,
    'Monthly water fee reminder',
    'You have ' || d.open_bills::text || ' unpaid month'
      || CASE WHEN d.open_bills = 1 THEN '' ELSE 's' END
      || ', PKR ' || d.owed::numeric(12, 2)::text || ' outstanding. Pay from the app or at the committee office.',
    'fee_reminder',
    '/member/bills'
  FROM due AS d
  WHERE d.owed > 0
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications AS n
      WHERE n.user_id = d.user_id
        AND n.kind = 'fee_reminder'
        AND n.created_at >= month_start
    );

  GET DIAGNOSTICS sent = ROW_COUNT;
  RETURN sent;
END;
$$;

SELECT cron.schedule(
  'nasirabad-fee-reminders',
  '0 4 * * *',
  $$SELECT private.send_fee_reminders()$$
);

REVOKE ALL ON FUNCTION public.my_billing_info() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_billing_info() TO authenticated;
REVOKE ALL ON FUNCTION public.register_push_token(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_token(text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.unregister_push_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unregister_push_token(text) TO authenticated;
REVOKE ALL ON FUNCTION private.notify_member_payment_submitted() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.queue_push_delivery() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.send_fee_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.send_fee_reminders() TO postgres, service_role;

COMMIT;
