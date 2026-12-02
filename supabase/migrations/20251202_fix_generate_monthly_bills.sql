-- Fix ambiguous period_year / period_month in generate_monthly_bills.
-- Function parameters had the same names as public.bills columns.

DROP FUNCTION IF EXISTS public.generate_monthly_bills(integer, integer);

CREATE FUNCTION public.generate_monthly_bills(
  target_year integer,
  target_month integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  policy public.billing_policies;
  created_count integer := 0;
  due date;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_ops() THEN
    RAISE EXCEPTION 'Only committee staff can generate bills';
  END IF;

  SELECT p.* INTO policy
  FROM public.billing_policies AS p
  WHERE p.is_active
  LIMIT 1;

  IF policy.id IS NULL OR NOT private.policy_is_ready(policy) THEN
    RAISE EXCEPTION 'Set residential fee, commercial fee and due day before generating bills';
  END IF;

  due := make_date(target_year, target_month, policy.due_day);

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
  SELECT
    c.id,
    c.member_id,
    policy.id,
    target_year,
    target_month,
    c.category,
    CASE
      WHEN c.category = 'commercial'::public.connection_category THEN policy.commercial_fee
      ELSE policy.residential_fee
    END,
    0,
    0,
    due,
    auth.uid()
  FROM public.connections AS c
  WHERE c.status = 'active'::public.connection_status
    AND NOT EXISTS (
      SELECT 1
      FROM public.bills AS b
      WHERE b.connection_id = c.id
        AND b.period_year = target_year
        AND b.period_month = target_month
    );

  GET DIAGNOSTICS created_count = ROW_COUNT;

  PERFORM private.write_audit(
    auth.uid(),
    'bills_generated',
    'bill',
    target_year::text || '-' || lpad(target_month::text, 2, '0'),
    jsonb_build_object('created_count', created_count)
  );

  RETURN created_count;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_monthly_bills(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_monthly_bills(integer, integer) TO authenticated;
