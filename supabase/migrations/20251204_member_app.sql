-- Member Android app: payment proof submissions, staff review, push tokens,
-- fee reminders and Member Code sign-in throttling.
-- Apply after 20251203_collect_member_months.sql. Additive only: no existing table,
-- column or function signature is removed or renamed.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- ---------------------------------------------------------------------------
-- Payment submissions
-- ---------------------------------------------------------------------------

CREATE TYPE public.payment_submission_status AS ENUM (
  'pending_verification',
  'approved',
  'rejected'
);

CREATE TABLE public.payment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members (id),
  bill_id uuid NOT NULL REFERENCES public.bills (id),
  connection_id uuid NOT NULL REFERENCES public.connections (id),
  period_year integer NOT NULL CHECK (period_year BETWEEN 2020 AND 2100),
  period_month smallint NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  method text NOT NULL CHECK (method IN ('jazzcash', 'easypaisa', 'bank_transfer', 'cash')),
  transaction_ref text CHECK (transaction_ref IS NULL OR char_length(transaction_ref) BETWEEN 4 AND 80),
  payer_account text CHECK (payer_account IS NULL OR char_length(payer_account) <= 60),
  member_note text CHECK (member_note IS NULL OR char_length(member_note) <= 500),
  proof_path text NOT NULL CHECK (char_length(proof_path) BETWEEN 10 AND 300),
  status public.payment_submission_status NOT NULL DEFAULT 'pending_verification',
  rejection_reason text CHECK (rejection_reason IS NULL OR char_length(rejection_reason) <= 500),
  submitted_by uuid NOT NULL REFERENCES public.profiles (id),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles (id),
  reviewed_at timestamptz,
  payment_id uuid UNIQUE REFERENCES public.payments (id),
  CONSTRAINT payment_submissions_rejected_needs_reason CHECK (
    status <> 'rejected'::public.payment_submission_status
    OR char_length(btrim(coalesce(rejection_reason, ''))) >= 3
  ),
  CONSTRAINT payment_submissions_approved_needs_payment CHECK (
    status <> 'approved'::public.payment_submission_status OR payment_id IS NOT NULL
  ),
  CONSTRAINT payment_submissions_reviewed_fields CHECK (
    status = 'pending_verification'::public.payment_submission_status
    OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  )
);

CREATE INDEX payment_submissions_member_idx
  ON public.payment_submissions (member_id, submitted_at DESC);
CREATE INDEX payment_submissions_status_idx
  ON public.payment_submissions (status, submitted_at DESC);
CREATE UNIQUE INDEX payment_submissions_one_pending_per_bill_idx
  ON public.payment_submissions (bill_id)
  WHERE status = 'pending_verification';

-- ---------------------------------------------------------------------------
-- Push tokens, app settings, sign-in throttling
-- ---------------------------------------------------------------------------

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

CREATE TABLE public.member_app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  fee_reminders_enabled boolean NOT NULL DEFAULT true,
  reminder_day smallint NOT NULL DEFAULT 5 CHECK (reminder_day BETWEEN 1 AND 28),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public.profiles (id)
);

INSERT INTO public.member_app_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

CREATE TABLE public.member_login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_code text NOT NULL,
  client_ip text,
  succeeded boolean NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX member_login_attempts_code_idx
  ON public.member_login_attempts (member_code, attempted_at DESC);
CREATE INDEX member_login_attempts_ip_idx
  ON public.member_login_attempts (client_ip, attempted_at DESC);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.notify_staff(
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
  SELECT p.id, title, body, kind, link_path
  FROM public.profiles AS p
  WHERE p.is_active
    AND p.role IN (
      'super_admin'::public.app_role,
      'committee'::public.app_role,
      'cashier'::public.app_role
    );
END;
$$;

CREATE OR REPLACE FUNCTION private.payment_method_label(method text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE method
    WHEN 'jazzcash' THEN 'JazzCash'
    WHEN 'easypaisa' THEN 'Easypaisa'
    WHEN 'bank_transfer' THEN 'Bank transfer'
    WHEN 'cash' THEN 'Cash'
    ELSE method
  END;
$$;

-- Approval issues its own "Payment approved" notice, so the generic receipt notice is
-- skipped for that transaction only. Every other receipt path is unchanged.
CREATE OR REPLACE FUNCTION private.notify_on_receipt()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF coalesce(current_setting('nasirabad.suppress_receipt_notice', true), '') = 'on' THEN
    RETURN NEW;
  END IF;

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

-- ---------------------------------------------------------------------------
-- Member functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.my_billing_info()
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

CREATE OR REPLACE FUNCTION public.submit_payment(
  target_year integer,
  target_month integer,
  amount numeric,
  method text,
  transaction_ref text,
  payer_account text,
  member_note text,
  proof_path text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller public.profiles;
  member public.members;
  policy public.billing_policies;
  connection public.connections;
  bill public.bills;
  submission public.payment_submissions;
  remaining numeric(12, 2);
  cleaned_ref text := nullif(btrim(coalesce(transaction_ref, '')), '');
  cleaned_account text := nullif(btrim(coalesce(payer_account, '')), '');
  cleaned_note text := nullif(btrim(coalesce(member_note, '')), '');
  cleaned_path text := btrim(coalesce(proof_path, ''));
  today date := (now() AT TIME ZONE 'Asia/Karachi')::date;
  period_label text;
BEGIN
  SELECT p.* INTO caller FROM public.profiles AS p WHERE p.id = auth.uid();
  IF caller.id IS NULL OR NOT caller.is_active OR caller.role <> 'member'::public.app_role THEN
    RAISE EXCEPTION 'Only active member accounts can submit payments';
  END IF;
  IF caller.must_change_password THEN
    RAISE EXCEPTION 'Change your password before submitting payments';
  END IF;

  SELECT m.* INTO member FROM public.members AS m WHERE m.user_id = caller.id;
  IF member.id IS NULL OR NOT member.is_active THEN
    RAISE EXCEPTION 'This member account is not active';
  END IF;

  IF target_year IS NULL OR target_month IS NULL OR target_month < 1 OR target_month > 12 THEN
    RAISE EXCEPTION 'Select a valid billing month';
  END IF;
  IF make_date(target_year, target_month, 1) > date_trunc('month', today)::date THEN
    RAISE EXCEPTION 'You cannot pay for a future month';
  END IF;
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'Enter the amount you paid';
  END IF;
  IF method IS NULL OR method NOT IN ('jazzcash', 'easypaisa', 'bank_transfer', 'cash') THEN
    RAISE EXCEPTION 'Select a payment method';
  END IF;
  IF method <> 'cash' AND (cleaned_ref IS NULL OR char_length(cleaned_ref) < 4) THEN
    RAISE EXCEPTION 'Enter the transaction ID from your payment';
  END IF;
  IF cleaned_path !~ ('^' || member.id::text || '/[0-9a-fA-F-]{36}\.(jpg|jpeg|png|webp)$') THEN
    RAISE EXCEPTION 'Upload the payment screenshot again';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM storage.objects AS o
    WHERE o.bucket_id = 'payment-proofs'
      AND o.name = cleaned_path
      AND o.owner_id = caller.id::text
  ) THEN
    RAISE EXCEPTION 'Upload the payment screenshot again';
  END IF;
  IF EXISTS (SELECT 1 FROM public.payment_submissions AS s WHERE s.proof_path = cleaned_path) THEN
    RAISE EXCEPTION 'This screenshot was already submitted';
  END IF;

  SELECT c.* INTO connection
  FROM public.connections AS c
  WHERE c.member_id = member.id
    AND c.status = 'active'::public.connection_status
  ORDER BY c.created_at DESC
  LIMIT 1;

  SELECT b.* INTO bill
  FROM public.bills AS b
  WHERE b.member_id = member.id
    AND b.period_year = target_year
    AND b.period_month = target_month
  ORDER BY (b.connection_id = connection.id) DESC NULLS LAST, b.issued_at
  LIMIT 1
  FOR UPDATE;

  IF bill.id IS NULL THEN
    IF connection.id IS NULL THEN
      RAISE EXCEPTION 'Your household has no active water connection';
    END IF;
    IF make_date(target_year, target_month, 1) < date_trunc('month', connection.created_at)::date THEN
      RAISE EXCEPTION 'That month is before your connection started';
    END IF;

    SELECT p.* INTO policy FROM public.billing_policies AS p WHERE p.is_active LIMIT 1;
    IF policy.id IS NULL OR NOT private.policy_is_ready(policy) THEN
      RAISE EXCEPTION 'The committee has not set the monthly fee yet';
    END IF;

    INSERT INTO public.bills (
      connection_id, member_id, policy_id, period_year, period_month, category,
      amount_due, late_fee, amount_paid, due_date, issued_by
    )
    VALUES (
      connection.id,
      member.id,
      policy.id,
      target_year,
      target_month,
      connection.category,
      CASE
        WHEN connection.category = 'commercial'::public.connection_category THEN policy.commercial_fee
        ELSE policy.residential_fee
      END,
      0,
      0,
      make_date(target_year, target_month, policy.due_day),
      NULL
    )
    RETURNING * INTO bill;
  END IF;

  remaining := bill.amount_due + bill.late_fee - bill.amount_paid;
  IF remaining <= 0 THEN
    RAISE EXCEPTION 'This month is already paid';
  END IF;
  IF amount > remaining THEN
    RAISE EXCEPTION 'Amount is larger than the remaining balance of PKR %', remaining;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.payment_submissions AS s
    WHERE s.bill_id = bill.id
      AND s.status = 'pending_verification'::public.payment_submission_status
  ) THEN
    RAISE EXCEPTION 'A payment for this month is already waiting for verification';
  END IF;

  INSERT INTO public.payment_submissions (
    member_id, bill_id, connection_id, period_year, period_month, amount, method,
    transaction_ref, payer_account, member_note, proof_path, submitted_by
  )
  VALUES (
    member.id, bill.id, bill.connection_id, bill.period_year, bill.period_month, amount, method,
    cleaned_ref, cleaned_account, cleaned_note, cleaned_path, caller.id
  )
  RETURNING * INTO submission;

  period_label := to_char(make_date(bill.period_year, bill.period_month, 1), 'FMMonth YYYY');

  PERFORM private.notify_staff(
    'Payment proof submitted',
    member.full_name || ' (' || member.member_code || ') sent PKR ' || amount::numeric(12, 2)::text
      || ' via ' || private.payment_method_label(method) || ' for ' || period_label || '.',
    'payment_submission',
    '/payment-submissions'
  );

  PERFORM private.notify_member(
    member.id,
    'Payment submitted',
    'Your PKR ' || amount::numeric(12, 2)::text || ' payment for ' || period_label
      || ' is waiting for committee verification.',
    'payment_submitted',
    '/member/bills'
  );

  PERFORM private.write_audit(
    caller.id,
    'payment_submitted',
    'payment_submission',
    submission.id::text,
    jsonb_build_object(
      'bill_id', bill.id,
      'amount', amount,
      'method', method,
      'period', bill.period_year::text || '-' || lpad(bill.period_month::text, 2, '0')
    )
  );

  RETURN jsonb_build_object(
    'submission_id', submission.id,
    'bill_id', bill.id,
    'status', submission.status,
    'amount', submission.amount
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.register_push_token(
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
  VALUES (auth.uid(), btrim(push_token), device_platform, nullif(left(btrim(coalesce(device_label, '')), 120), ''))
  ON CONFLICT (token) DO UPDATE
    SET user_id = excluded.user_id,
        platform = excluded.platform,
        device_name = excluded.device_name,
        last_seen_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.unregister_push_token(push_token text)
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

-- ---------------------------------------------------------------------------
-- Staff review
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.review_payment_submission(
  target uuid,
  approve boolean,
  reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  submission public.payment_submissions;
  bill public.bills;
  payment public.payments;
  receipt public.receipts;
  remaining numeric(12, 2);
  cleaned_reason text := nullif(btrim(coalesce(reason, '')), '');
  period_label text;
  ledger_method public.payment_method;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_staff() THEN
    RAISE EXCEPTION 'Only committee staff can review payments';
  END IF;
  IF approve IS NULL THEN
    RAISE EXCEPTION 'Choose approve or reject';
  END IF;

  SELECT s.* INTO submission
  FROM public.payment_submissions AS s
  WHERE s.id = target
  FOR UPDATE;

  IF submission.id IS NULL THEN
    RAISE EXCEPTION 'Payment submission not found';
  END IF;
  IF submission.status <> 'pending_verification'::public.payment_submission_status THEN
    RAISE EXCEPTION 'This submission was already reviewed';
  END IF;
  IF submission.submitted_by = auth.uid() THEN
    RAISE EXCEPTION 'You cannot review your own payment';
  END IF;

  period_label := to_char(make_date(submission.period_year, submission.period_month, 1), 'FMMonth YYYY');

  IF NOT approve THEN
    IF cleaned_reason IS NULL OR char_length(cleaned_reason) < 3 THEN
      RAISE EXCEPTION 'A rejection reason is required';
    END IF;

    UPDATE public.payment_submissions
    SET status = 'rejected'::public.payment_submission_status,
        rejection_reason = left(cleaned_reason, 500),
        reviewed_by = auth.uid(),
        reviewed_at = now()
    WHERE id = submission.id
    RETURNING * INTO submission;

    PERFORM private.notify_member(
      submission.member_id,
      'Payment rejected',
      'Your PKR ' || submission.amount::text || ' payment for ' || period_label
        || ' was not accepted. Reason: ' || left(cleaned_reason, 200),
      'payment_rejected',
      '/member/bills'
    );

    PERFORM private.write_audit(
      auth.uid(),
      'payment_submission_rejected',
      'payment_submission',
      submission.id::text,
      jsonb_build_object('reason', left(cleaned_reason, 200))
    );

    RETURN jsonb_build_object('submission_id', submission.id, 'status', submission.status);
  END IF;

  SELECT b.* INTO bill FROM public.bills AS b WHERE b.id = submission.bill_id FOR UPDATE;
  remaining := bill.amount_due + bill.late_fee - bill.amount_paid;
  IF remaining <= 0 THEN
    RAISE EXCEPTION 'This month is already fully paid. Reject this submission instead.';
  END IF;
  IF submission.amount > remaining THEN
    RAISE EXCEPTION 'Only PKR % is still owed for this month. Reject this submission instead.', remaining;
  END IF;

  ledger_method := CASE submission.method
    WHEN 'cash' THEN 'cash'::public.payment_method
    WHEN 'bank_transfer' THEN 'bank_transfer'::public.payment_method
    ELSE 'other'::public.payment_method
  END;

  INSERT INTO public.payments (
    member_id, bill_id, connection_id, amount, kind, method, notes, collected_at, collected_by
  )
  VALUES (
    submission.member_id,
    bill.id,
    bill.connection_id,
    submission.amount,
    'collection'::public.payment_kind,
    ledger_method,
    left(
      'Member app · ' || private.payment_method_label(submission.method)
        || coalesce(' · Ref ' || submission.transaction_ref, ''),
      500
    ),
    submission.submitted_at,
    auth.uid()
  )
  RETURNING * INTO payment;

  UPDATE public.bills
  SET amount_paid = amount_paid + submission.amount
  WHERE id = bill.id
  RETURNING * INTO bill;

  PERFORM set_config('nasirabad.suppress_receipt_notice', 'on', true);

  INSERT INTO public.receipts (payment_id, member_id, receipt_number, issued_by)
  VALUES (
    payment.id,
    submission.member_id,
    private.next_receipt_number(now()),
    auth.uid()
  )
  RETURNING * INTO receipt;

  PERFORM set_config('nasirabad.suppress_receipt_notice', 'off', true);

  UPDATE public.payment_submissions
  SET status = 'approved'::public.payment_submission_status,
      payment_id = payment.id,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  WHERE id = submission.id
  RETURNING * INTO submission;

  PERFORM private.notify_member(
    submission.member_id,
    'Payment approved',
    'Your PKR ' || submission.amount::text || ' payment for ' || period_label
      || ' was approved. Receipt ' || receipt.receipt_number || ' is ready.',
    'payment_approved',
    '/member/receipts'
  );

  PERFORM private.write_audit(
    auth.uid(),
    'payment_submission_approved',
    'payment_submission',
    submission.id::text,
    jsonb_build_object(
      'payment_id', payment.id,
      'receipt_number', receipt.receipt_number,
      'bill_status', bill.status
    )
  );

  RETURN jsonb_build_object(
    'submission_id', submission.id,
    'status', submission.status,
    'payment_id', payment.id,
    'receipt_number', receipt.receipt_number,
    'bill_status', bill.status
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Push delivery: every new notification row asks the send-push Edge Function to
-- deliver it. The function URL and shared secret live in Supabase Vault as
-- 'project_url' and 'push_webhook_secret'. Until both exist this is a no-op, and
-- a delivery problem never blocks the notification insert.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.queue_push_delivery()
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

-- ---------------------------------------------------------------------------
-- Monthly fee reminders (daily cron; sends once per month on reminder_day)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.send_fee_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  settings public.member_app_settings;
  today date := (now() AT TIME ZONE 'Asia/Karachi')::date;
  month_start date := date_trunc('month', (now() AT TIME ZONE 'Asia/Karachi'))::date;
  policy public.billing_policies;
  sent integer := 0;
BEGIN
  SELECT s.* INTO settings FROM public.member_app_settings AS s WHERE s.id;
  IF settings.id IS NULL OR NOT settings.fee_reminders_enabled THEN
    RETURN 0;
  END IF;
  IF extract(day FROM today)::integer <> settings.reminder_day THEN
    RETURN 0;
  END IF;

  SELECT p.* INTO policy FROM public.billing_policies AS p WHERE p.is_active LIMIT 1;

  WITH due AS (
    SELECT
      m.id AS member_id,
      m.user_id,
      count(b.id) FILTER (
        WHERE b.status IN ('unpaid'::public.bill_status, 'partial'::public.bill_status, 'overdue'::public.bill_status)
      ) AS open_bills,
      coalesce(sum(b.amount_due + b.late_fee - b.amount_paid) FILTER (
        WHERE b.status IN ('unpaid'::public.bill_status, 'partial'::public.bill_status, 'overdue'::public.bill_status)
      ), 0) AS owed,
      bool_or(b.period_year = extract(year FROM today)::integer
        AND b.period_month = extract(month FROM today)::integer) AS has_current_bill,
      (
        SELECT c.category FROM public.connections AS c
        WHERE c.member_id = m.id AND c.status = 'active'::public.connection_status
        ORDER BY c.created_at DESC LIMIT 1
      ) AS category
    FROM public.members AS m
    JOIN public.profiles AS p ON p.id = m.user_id
    LEFT JOIN public.bills AS b ON b.member_id = m.id
    WHERE m.is_active
      AND p.is_active
      AND p.role = 'member'::public.app_role
    GROUP BY m.id, m.user_id
  ),
  targets AS (
    SELECT
      d.*,
      d.open_bills + CASE WHEN coalesce(d.has_current_bill, false) THEN 0 ELSE 1 END AS months_due,
      d.owed + CASE
        WHEN coalesce(d.has_current_bill, false) OR policy.id IS NULL THEN 0
        WHEN d.category = 'commercial'::public.connection_category THEN coalesce(policy.commercial_fee, 0)
        ELSE coalesce(policy.residential_fee, 0)
      END AS total_due
    FROM due AS d
    WHERE d.category IS NOT NULL
      AND (d.open_bills > 0 OR NOT coalesce(d.has_current_bill, false))
      AND NOT EXISTS (
        SELECT 1 FROM public.notifications AS n
        WHERE n.user_id = d.user_id
          AND n.kind = 'fee_reminder'
          AND n.created_at >= month_start
      )
  )
  INSERT INTO public.notifications (user_id, title, body, kind, link_path)
  SELECT
    t.user_id,
    'Monthly water fee reminder',
    'Your water fee for ' || to_char(today, 'FMMonth YYYY') || ' is due. '
      || t.months_due::text || ' unpaid month' || CASE WHEN t.months_due = 1 THEN '' ELSE 's' END
      || ', PKR ' || t.total_due::text || ' outstanding.',
    'fee_reminder',
    '/member/bills'
  FROM targets AS t;

  GET DIAGNOSTICS sent = ROW_COUNT;
  RETURN sent;
END;
$$;

SELECT cron.schedule(
  'nasirabad-fee-reminders',
  '0 4 * * *',
  $$SELECT private.send_fee_reminders()$$
);

-- ---------------------------------------------------------------------------
-- Storage: private bucket for payment screenshots
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  false,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

CREATE POLICY payment_proofs_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND private.caller_has_role('member'::public.app_role)
    AND (storage.foldername(name))[1] = private.caller_member_id()::text
  );

CREATE POLICY payment_proofs_select_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (storage.foldername(name))[1] = private.caller_member_id()::text
  );

CREATE POLICY payment_proofs_select_staff
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND private.caller_is_staff());

-- ---------------------------------------------------------------------------
-- Row level security and grants
-- ---------------------------------------------------------------------------

ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_submissions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens FORCE ROW LEVEL SECURITY;
ALTER TABLE public.member_app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_app_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.member_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_login_attempts FORCE ROW LEVEL SECURITY;

CREATE POLICY payment_submissions_select_own
  ON public.payment_submissions FOR SELECT TO authenticated
  USING (member_id = private.caller_member_id());

CREATE POLICY payment_submissions_select_staff
  ON public.payment_submissions FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY device_push_tokens_select_own
  ON public.device_push_tokens FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY member_app_settings_select_staff
  ON public.member_app_settings FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY member_app_settings_update_ops
  ON public.member_app_settings FOR UPDATE TO authenticated
  USING (private.caller_is_ops())
  WITH CHECK (private.caller_is_ops());

REVOKE ALL ON TABLE public.payment_submissions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.device_push_tokens FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.member_app_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.member_login_attempts FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.payment_submissions TO authenticated;
GRANT SELECT ON TABLE public.device_push_tokens TO authenticated;
GRANT SELECT, UPDATE (fee_reminders_enabled, reminder_day, updated_at, updated_by)
  ON TABLE public.member_app_settings TO authenticated;

GRANT ALL ON TABLE public.payment_submissions TO postgres, service_role;
GRANT ALL ON TABLE public.device_push_tokens TO postgres, service_role;
GRANT ALL ON TABLE public.member_app_settings TO postgres, service_role;
GRANT ALL ON TABLE public.member_login_attempts TO postgres, service_role;

GRANT USAGE ON TYPE public.payment_submission_status TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.notify_staff(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.payment_method_label(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.queue_push_delivery() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.send_fee_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.notify_staff(text, text, text, text) TO postgres, service_role;
GRANT EXECUTE ON FUNCTION private.payment_method_label(text) TO postgres, service_role;
GRANT EXECUTE ON FUNCTION private.send_fee_reminders() TO postgres, service_role;

REVOKE ALL ON FUNCTION public.my_billing_info() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_billing_info() TO authenticated;

REVOKE ALL ON FUNCTION public.submit_payment(integer, integer, numeric, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_payment(integer, integer, numeric, text, text, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.register_push_token(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_push_token(text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.unregister_push_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unregister_push_token(text) TO authenticated;

REVOKE ALL ON FUNCTION public.review_payment_submission(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_payment_submission(uuid, boolean, text) TO authenticated;

COMMIT;
