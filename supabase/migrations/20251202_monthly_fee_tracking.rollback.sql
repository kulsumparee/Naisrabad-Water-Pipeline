-- Restore record_bill_payment without a collected_on argument.

BEGIN;

DROP FUNCTION IF EXISTS public.record_bill_payment(uuid, numeric, public.payment_method, text, timestamptz);

CREATE FUNCTION public.record_bill_payment(
  target_bill uuid,
  amount numeric,
  method public.payment_method,
  notes text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  bill public.bills;
  remaining numeric(12, 2);
  payment public.payments;
  receipt public.receipts;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_staff() THEN
    RAISE EXCEPTION 'Only staff can record payments';
  END IF;
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  SELECT b.* INTO bill FROM public.bills AS b WHERE b.id = target_bill FOR UPDATE;
  IF bill.id IS NULL THEN
    RAISE EXCEPTION 'Bill not found';
  END IF;

  remaining := bill.amount_due + bill.late_fee - bill.amount_paid;
  IF remaining <= 0 THEN
    RAISE EXCEPTION 'This bill is already paid';
  END IF;
  IF amount > remaining THEN
    RAISE EXCEPTION 'Amount is larger than the remaining balance';
  END IF;

  INSERT INTO public.payments (
    member_id, bill_id, connection_id, amount, kind, method, notes, collected_by
  )
  VALUES (
    bill.member_id,
    bill.id,
    bill.connection_id,
    amount,
    'collection'::public.payment_kind,
    method,
    nullif(btrim(coalesce(notes, '')), ''),
    auth.uid()
  )
  RETURNING * INTO payment;

  UPDATE public.bills
  SET amount_paid = amount_paid + amount
  WHERE id = bill.id
  RETURNING * INTO bill;

  INSERT INTO public.receipts (payment_id, member_id, receipt_number, issued_by)
  VALUES (
    payment.id,
    bill.member_id,
    private.next_receipt_number(payment.collected_at),
    auth.uid()
  )
  RETURNING * INTO receipt;

  PERFORM private.write_audit(
    auth.uid(),
    'payment_recorded',
    'payment',
    payment.id::text,
    jsonb_build_object('kind', payment.kind, 'receipt_number', receipt.receipt_number)
  );

  RETURN jsonb_build_object(
    'payment_id', payment.id,
    'receipt_number', receipt.receipt_number,
    'bill_status', bill.status,
    'amount', payment.amount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_bill_payment(uuid, numeric, public.payment_method, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_bill_payment(uuid, numeric, public.payment_method, text) TO authenticated;

COMMIT;
