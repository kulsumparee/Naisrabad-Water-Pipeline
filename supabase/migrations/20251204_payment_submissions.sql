-- Member phone app payment proofs. Staff inspect the screenshot, then approve
-- (issues the receipt) or reject. Does not change the PKR 100 monthly fee.

BEGIN;

CREATE TYPE public.payment_submission_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.payment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members (id),
  bill_id uuid REFERENCES public.bills (id),
  period_year integer NOT NULL CHECK (period_year BETWEEN 2020 AND 2100),
  period_month smallint NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  channel text NOT NULL CHECK (channel IN ('bank_transfer', 'easypaisa', 'jazzcash')),
  transaction_id text NOT NULL CHECK (char_length(transaction_id) BETWEEN 3 AND 64),
  proof_path text NOT NULL CHECK (char_length(proof_path) BETWEEN 8 AND 400),
  status public.payment_submission_status NOT NULL DEFAULT 'pending',
  rejection_reason text CHECK (rejection_reason IS NULL OR char_length(rejection_reason) <= 500),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles (id),
  receipt_numbers text[]
);

CREATE INDEX payment_submissions_status_idx
  ON public.payment_submissions (status, submitted_at DESC);
CREATE INDEX payment_submissions_member_idx
  ON public.payment_submissions (member_id, submitted_at DESC);
CREATE UNIQUE INDEX payment_submissions_one_pending_idx
  ON public.payment_submissions (member_id, period_year, period_month)
  WHERE status = 'pending';

ALTER TABLE public.payment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_submissions FORCE ROW LEVEL SECURITY;

CREATE POLICY payment_submissions_select_staff
  ON public.payment_submissions FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY payment_submissions_select_own
  ON public.payment_submissions FOR SELECT TO authenticated
  USING (member_id = private.caller_member_id());

REVOKE ALL ON TABLE public.payment_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.payment_submissions TO authenticated, service_role;
GRANT ALL ON TABLE public.payment_submissions TO postgres, service_role;

GRANT USAGE ON TYPE public.payment_submission_status TO authenticated, service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-proofs',
  'payment-proofs',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY payment_proofs_insert_own
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND split_part(name, '/', 1) = private.caller_member_id()::text
  );

CREATE POLICY payment_proofs_select_staff
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND private.caller_is_staff());

CREATE POLICY payment_proofs_select_own
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND split_part(name, '/', 1) = private.caller_member_id()::text
  );

CREATE POLICY payment_proofs_delete_own
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND split_part(name, '/', 1) = private.caller_member_id()::text
  );

CREATE FUNCTION private.notify_staff_payment_submission(
  title text,
  body text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, body, kind, link_path)
  SELECT
    p.id,
    title,
    body,
    'payment_submission',
    '/admin/payment-verification'
  FROM public.profiles AS p
  WHERE p.is_active
    AND p.role IN (
      'super_admin'::public.app_role,
      'committee'::public.app_role,
      'cashier'::public.app_role
    );
END;
$$;

CREATE FUNCTION public.submit_payment_proof(
  target_year integer,
  target_month integer,
  channel text,
  transaction_id text,
  proof_path text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  member_id uuid;
  bill public.bills;
  remaining numeric(12, 2);
  submission_id uuid;
  member_name text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  member_id := private.caller_member_id();
  IF member_id IS NULL THEN
    RAISE EXCEPTION 'Only members can submit a payment screenshot';
  END IF;
  IF target_year IS NULL OR target_year < 2000 OR target_year > 2100 THEN
    RAISE EXCEPTION 'Select a valid year';
  END IF;
  IF target_month IS NULL OR target_month < 1 OR target_month > 12 THEN
    RAISE EXCEPTION 'Select a valid month';
  END IF;
  IF channel IS NULL OR channel NOT IN ('bank_transfer', 'easypaisa', 'jazzcash') THEN
    RAISE EXCEPTION 'Select how you paid';
  END IF;
  IF transaction_id IS NULL OR char_length(btrim(transaction_id)) < 3 THEN
    RAISE EXCEPTION 'Enter the transaction ID from the transfer';
  END IF;
  IF proof_path IS NULL OR split_part(proof_path, '/', 1) IS DISTINCT FROM member_id::text THEN
    RAISE EXCEPTION 'Upload the payment screenshot first';
  END IF;

  SELECT b.* INTO bill
  FROM public.bills AS b
  WHERE b.member_id = member_id
    AND b.period_year = target_year
    AND b.period_month = target_month
  ORDER BY b.issued_at DESC
  LIMIT 1;
  IF bill.id IS NULL THEN
    RAISE EXCEPTION 'No bill was found for that month';
  END IF;
  IF bill.status = 'paid'::public.bill_status THEN
    RAISE EXCEPTION 'That month is already paid';
  END IF;

  remaining := greatest(0, bill.amount_due + bill.late_fee - bill.amount_paid);
  IF remaining <= 0 THEN
    RAISE EXCEPTION 'That month is already paid';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.payment_submissions AS s
    WHERE s.member_id = member_id
      AND s.period_year = target_year
      AND s.period_month = target_month
      AND s.status = 'pending'
  ) THEN
    RAISE EXCEPTION 'This month already has a screenshot waiting for the office';
  END IF;

  INSERT INTO public.payment_submissions (
    member_id,
    bill_id,
    period_year,
    period_month,
    amount,
    channel,
    transaction_id,
    proof_path
  )
  VALUES (
    member_id,
    bill.id,
    target_year,
    target_month,
    remaining,
    channel,
    btrim(transaction_id),
    proof_path
  )
  RETURNING id INTO submission_id;

  SELECT m.full_name INTO member_name
  FROM public.members AS m
  WHERE m.id = member_id;

  PERFORM private.notify_staff_payment_submission(
    'Payment screenshot received',
    coalesce(member_name, 'A member')
      || ' sent a screenshot for '
      || to_char(make_date(target_year, target_month, 1), 'FMMonth YYYY')
      || '.'
  );

  PERFORM private.write_audit(
    auth.uid(),
    'payment_proof_submitted',
    'payment_submission',
    submission_id::text,
    jsonb_build_object(
      'member_id', member_id,
      'year', target_year,
      'month', target_month,
      'amount', remaining,
      'channel', channel
    )
  );

  RETURN submission_id;
END;
$$;

CREATE FUNCTION public.review_payment_submission(
  submission_id uuid,
  approve boolean,
  rejection_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  submission public.payment_submissions;
  collected jsonb;
  method public.payment_method;
  numbers text[] := ARRAY[]::text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_staff() THEN
    RAISE EXCEPTION 'Only staff can verify payments';
  END IF;

  SELECT s.* INTO submission
  FROM public.payment_submissions AS s
  WHERE s.id = submission_id
  FOR UPDATE;
  IF submission.id IS NULL THEN
    RAISE EXCEPTION 'Submission not found';
  END IF;
  IF submission.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'This screenshot was already reviewed';
  END IF;

  IF approve THEN
    method := CASE
      WHEN submission.channel = 'bank_transfer' THEN 'bank_transfer'::public.payment_method
      ELSE 'other'::public.payment_method
    END;
    collected := public.collect_member_months(
      submission.member_id,
      jsonb_build_array(
        jsonb_build_object('year', submission.period_year, 'month', submission.period_month)
      ),
      method,
      'Phone app · '
        || submission.channel
        || CASE
          WHEN submission.transaction_id IS NULL THEN ''
          ELSE ' · ' || submission.transaction_id
        END,
      submission.submitted_at
    );
    SELECT coalesce(array_agg(item->>'receipt_number'), ARRAY[]::text[])
      INTO numbers
    FROM jsonb_array_elements(coalesce(collected->'receipts', '[]'::jsonb)) AS item;

    UPDATE public.payment_submissions
    SET
      status = 'approved',
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      receipt_numbers = numbers,
      rejection_reason = NULL
    WHERE id = submission.id;

    PERFORM private.notify_member(
      submission.member_id,
      'Payment approved',
      'Your '
        || to_char(make_date(submission.period_year, submission.period_month, 1), 'FMMonth YYYY')
        || ' fee was marked paid. Open Receipts to view it.',
      'payment',
      '/member/receipts'
    );
  ELSE
    IF rejection_reason IS NULL OR char_length(btrim(rejection_reason)) < 3 THEN
      RAISE EXCEPTION 'Enter why this payment was rejected';
    END IF;

    UPDATE public.payment_submissions
    SET
      status = 'rejected',
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      rejection_reason = btrim(rejection_reason)
    WHERE id = submission.id;

    PERFORM private.notify_member(
      submission.member_id,
      'Payment screenshot not accepted',
      'The office could not verify your '
        || to_char(make_date(submission.period_year, submission.period_month, 1), 'FMMonth YYYY')
        || ' screenshot. '
        || btrim(rejection_reason),
      'payment',
      '/member/bills'
    );
  END IF;

  PERFORM private.write_audit(
    auth.uid(),
    CASE WHEN approve THEN 'payment_proof_approved' ELSE 'payment_proof_rejected' END,
    'payment_submission',
    submission.id::text,
    jsonb_build_object(
      'member_id', submission.member_id,
      'approve', approve
    )
  );

  RETURN jsonb_build_object(
    'id', submission.id,
    'status', CASE WHEN approve THEN 'approved' ELSE 'rejected' END,
    'receipts', coalesce(collected->'receipts', '[]'::jsonb),
    'total', coalesce(collected->>'total', '0')::numeric
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_payment_proof(integer, integer, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_payment_proof(integer, integer, text, text, text)
  TO authenticated;

REVOKE ALL ON FUNCTION public.review_payment_submission(uuid, boolean, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_payment_submission(uuid, boolean, text)
  TO authenticated;

COMMIT;
