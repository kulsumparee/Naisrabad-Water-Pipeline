-- Let staff collect one, several, or a full year of months in one sitting.
-- Missing bills for the member’s active tap are created from the current policy.

CREATE FUNCTION public.collect_member_months(
  target_member uuid,
  periods jsonb,
  method public.payment_method,
  notes text DEFAULT NULL,
  collected_on timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  policy public.billing_policies;
  connection public.connections;
  bill public.bills;
  payment public.payments;
  receipt public.receipts;
  paid_at timestamptz := coalesce(collected_on, now());
  period jsonb;
  target_year integer;
  target_month integer;
  due date;
  remaining numeric(12, 2);
  results jsonb := '[]'::jsonb;
  skipped jsonb := '[]'::jsonb;
  total numeric(12, 2) := 0;
  period_count integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_staff() THEN
    RAISE EXCEPTION 'Only staff can record payments';
  END IF;
  IF jsonb_typeof(periods) IS DISTINCT FROM 'array' OR jsonb_array_length(periods) = 0 THEN
    RAISE EXCEPTION 'Select the months this payment is for';
  END IF;
  IF jsonb_array_length(periods) > 24 THEN
    RAISE EXCEPTION 'Select at most 24 months at a time';
  END IF;
  IF paid_at::date > current_date THEN
    RAISE EXCEPTION 'Payment date cannot be in the future';
  END IF;

  SELECT p.* INTO policy
  FROM public.billing_policies AS p
  WHERE p.is_active
  LIMIT 1;
  IF policy.id IS NULL OR NOT private.policy_is_ready(policy) THEN
    RAISE EXCEPTION 'Set the due day before collecting fees';
  END IF;

  SELECT c.* INTO connection
  FROM public.connections AS c
  WHERE c.member_id = target_member
    AND c.status = 'active'::public.connection_status
  ORDER BY c.created_at DESC
  LIMIT 1;
  IF connection.id IS NULL THEN
    RAISE EXCEPTION 'This household has no active water tap';
  END IF;

  FOR period IN
    SELECT value
    FROM jsonb_array_elements(periods) AS items(value)
    ORDER BY (value->>'year')::integer, (value->>'month')::integer
  LOOP
    target_year := nullif(period->>'year', '')::integer;
    target_month := nullif(period->>'month', '')::integer;
    IF target_year IS NULL OR target_year < 2000 OR target_year > 2100 THEN
      RAISE EXCEPTION 'Select a valid year';
    END IF;
    IF target_month IS NULL OR target_month < 1 OR target_month > 12 THEN
      RAISE EXCEPTION 'Select a valid month';
    END IF;

    period_count := period_count + 1;
    due := make_date(target_year, target_month, policy.due_day);

    SELECT b.* INTO bill
    FROM public.bills AS b
    WHERE b.connection_id = connection.id
      AND b.period_year = target_year
      AND b.period_month = target_month
    FOR UPDATE;

    IF bill.id IS NULL THEN
      INSERT INTO public.bills (
        connection_id,
        member_id,
        policy_id,
        period_year,
        period_month,
        category,
        amount_due,
        late_fee,
        amount_paid,
        due_date,
        issued_by
      )
      VALUES (
        connection.id,
        target_member,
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
        due,
        auth.uid()
      )
      RETURNING * INTO bill;
    END IF;

    remaining := bill.amount_due + bill.late_fee - bill.amount_paid;
    IF remaining <= 0 THEN
      skipped := skipped || jsonb_build_object(
        'year', target_year,
        'month', target_month,
        'reason', 'already_paid'
      );
      CONTINUE;
    END IF;

    INSERT INTO public.payments (
      member_id, bill_id, connection_id, amount, kind, method, notes, collected_at, collected_by
    )
    VALUES (
      target_member,
      bill.id,
      connection.id,
      remaining,
      'collection'::public.payment_kind,
      method,
      nullif(btrim(coalesce(notes, '')), ''),
      paid_at,
      auth.uid()
    )
    RETURNING * INTO payment;

    UPDATE public.bills
    SET amount_paid = amount_paid + remaining
    WHERE id = bill.id
    RETURNING * INTO bill;

    INSERT INTO public.receipts (payment_id, member_id, receipt_number, issued_at, issued_by)
    VALUES (
      payment.id,
      target_member,
      private.next_receipt_number(payment.collected_at),
      payment.collected_at,
      auth.uid()
    )
    RETURNING * INTO receipt;

    total := total + remaining;
    results := results || jsonb_build_object(
      'payment_id', payment.id,
      'receipt_number', receipt.receipt_number,
      'amount', remaining,
      'year', target_year,
      'month', target_month
    );
  END LOOP;

  IF jsonb_array_length(results) = 0 THEN
    RAISE EXCEPTION 'Those months are already paid';
  END IF;

  PERFORM private.write_audit(
    auth.uid(),
    'payment_recorded',
    'member',
    target_member::text,
    jsonb_build_object(
      'kind', 'collection',
      'months', period_count,
      'total', total,
      'receipts', results
    )
  );

  RETURN jsonb_build_object(
    'total', total,
    'receipts', results,
    'skipped', skipped
  );
END;
$$;

REVOKE ALL ON FUNCTION public.collect_member_months(uuid, jsonb, public.payment_method, text, timestamptz)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.collect_member_months(uuid, jsonb, public.payment_method, text, timestamptz)
  TO authenticated;
