-- Only staff may apply late fees. Members must not update the whole village.

CREATE OR REPLACE FUNCTION public.refresh_overdue_bills()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  policy public.billing_policies;
  updated_count integer := 0;
BEGIN
  IF NOT private.caller_is_staff() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  SELECT p.* INTO policy
  FROM public.billing_policies AS p
  WHERE p.is_active
  LIMIT 1;

  UPDATE public.bills AS b
  SET
    late_fee = CASE
      WHEN b.late_fee = 0 AND coalesce(policy.late_fee_amount, 0) > 0
        THEN policy.late_fee_amount
      ELSE b.late_fee
    END
  WHERE b.status IN (
      'unpaid'::public.bill_status,
      'partial'::public.bill_status,
      'overdue'::public.bill_status
    )
    AND b.amount_paid < (b.amount_due + CASE
      WHEN b.late_fee = 0 AND coalesce(policy.late_fee_amount, 0) > 0
        THEN policy.late_fee_amount
      ELSE b.late_fee
    END)
    AND current_date > (b.due_date + coalesce(policy.late_fee_grace_days, 0));

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_overdue_bills() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refresh_overdue_bills() TO authenticated, service_role;
