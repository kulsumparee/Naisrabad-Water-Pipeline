-- Phase 3: configurable billing policy, bills, payments and receipts.
-- Do not seed fee amounts or due dates. Committee policy must be saved first.

BEGIN;

CREATE TYPE public.bill_status AS ENUM ('unpaid', 'partial', 'paid', 'overdue');
CREATE TYPE public.payment_kind AS ENUM ('collection', 'advance');
CREATE TYPE public.payment_method AS ENUM ('cash', 'bank_transfer', 'other');

CREATE TABLE public.billing_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  residential_fee numeric(12, 2) CHECK (residential_fee IS NULL OR residential_fee >= 0),
  commercial_fee numeric(12, 2) CHECK (commercial_fee IS NULL OR commercial_fee >= 0),
  due_day smallint CHECK (due_day IS NULL OR due_day BETWEEN 1 AND 28),
  late_fee_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (late_fee_amount >= 0),
  late_fee_grace_days smallint NOT NULL DEFAULT 0 CHECK (late_fee_grace_days >= 0),
  currency text NOT NULL DEFAULT 'PKR' CHECK (currency = 'PKR'),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles (id)
);

CREATE UNIQUE INDEX billing_policies_one_active_idx
  ON public.billing_policies (is_active)
  WHERE is_active;

CREATE TABLE public.bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES public.connections (id),
  member_id uuid NOT NULL REFERENCES public.members (id),
  policy_id uuid REFERENCES public.billing_policies (id),
  period_year integer NOT NULL CHECK (period_year BETWEEN 2020 AND 2100),
  period_month smallint NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  category public.connection_category NOT NULL,
  amount_due numeric(12, 2) NOT NULL CHECK (amount_due >= 0),
  late_fee numeric(12, 2) NOT NULL DEFAULT 0 CHECK (late_fee >= 0),
  amount_paid numeric(12, 2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  due_date date NOT NULL,
  status public.bill_status NOT NULL DEFAULT 'unpaid',
  issued_at timestamptz NOT NULL DEFAULT now(),
  issued_by uuid REFERENCES public.profiles (id),
  UNIQUE (connection_id, period_year, period_month)
);

CREATE INDEX bills_member_idx ON public.bills (member_id);
CREATE INDEX bills_status_idx ON public.bills (status);
CREATE INDEX bills_period_idx ON public.bills (period_year, period_month);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members (id),
  bill_id uuid REFERENCES public.bills (id),
  connection_id uuid REFERENCES public.connections (id),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  kind public.payment_kind NOT NULL,
  method public.payment_method NOT NULL DEFAULT 'cash',
  notes text CHECK (notes IS NULL OR char_length(notes) <= 500),
  collected_at timestamptz NOT NULL DEFAULT now(),
  collected_by uuid REFERENCES public.profiles (id),
  CONSTRAINT payments_collection_needs_bill CHECK (
    kind <> 'collection'::public.payment_kind OR bill_id IS NOT NULL
  ),
  CONSTRAINT payments_advance_has_no_bill CHECK (
    kind <> 'advance'::public.payment_kind OR bill_id IS NULL
  )
);

CREATE INDEX payments_member_idx ON public.payments (member_id);
CREATE INDEX payments_bill_idx ON public.payments (bill_id);
CREATE INDEX payments_collected_idx ON public.payments (collected_at DESC);

CREATE TABLE public.receipt_sequences (
  year integer PRIMARY KEY,
  last_value bigint NOT NULL DEFAULT 0
);

CREATE TABLE public.receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL UNIQUE REFERENCES public.payments (id) ON DELETE RESTRICT,
  member_id uuid NOT NULL REFERENCES public.members (id),
  receipt_number text NOT NULL UNIQUE,
  issued_at timestamptz NOT NULL DEFAULT now(),
  issued_by uuid REFERENCES public.profiles (id)
);

CREATE INDEX receipts_member_idx ON public.receipts (member_id);
CREATE INDEX receipts_issued_idx ON public.receipts (issued_at DESC);

CREATE OR REPLACE FUNCTION private.policy_is_ready(policy public.billing_policies)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT policy.residential_fee IS NOT NULL
     AND policy.commercial_fee IS NOT NULL
     AND policy.due_day IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION private.next_receipt_number(issued_at timestamptz)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  issue_year integer := extract(year FROM issued_at)::integer;
  next_value bigint;
BEGIN
  INSERT INTO public.receipt_sequences (year, last_value)
  VALUES (issue_year, 1)
  ON CONFLICT (year) DO UPDATE
    SET last_value = public.receipt_sequences.last_value + 1
  RETURNING last_value INTO next_value;

  RETURN 'R-' || issue_year::text || '-' || lpad(next_value::text, 6, '0');
END;
$$;

CREATE OR REPLACE FUNCTION private.sync_bill_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  remaining numeric(12, 2);
  next_status public.bill_status;
BEGIN
  remaining := NEW.amount_due + NEW.late_fee - NEW.amount_paid;
  IF remaining <= 0 THEN
    next_status := 'paid'::public.bill_status;
  ELSIF NEW.amount_paid > 0 AND current_date <= NEW.due_date THEN
    next_status := 'partial'::public.bill_status;
  ELSIF current_date > NEW.due_date THEN
    next_status := 'overdue'::public.bill_status;
  ELSIF NEW.amount_paid > 0 THEN
    next_status := 'partial'::public.bill_status;
  ELSE
    next_status := 'unpaid'::public.bill_status;
  END IF;
  NEW.status := next_status;
  RETURN NEW;
END;
$$;

CREATE TRIGGER bills_touch_updated_status
  BEFORE INSERT OR UPDATE OF amount_due, late_fee, amount_paid, due_date
  ON public.bills
  FOR EACH ROW
  EXECUTE FUNCTION private.sync_bill_status();

CREATE TRIGGER billing_policies_touch_updated_at
  BEFORE UPDATE ON public.billing_policies
  FOR EACH ROW
  EXECUTE FUNCTION private.touch_updated_at();

CREATE OR REPLACE FUNCTION public.save_billing_policy(
  residential_fee numeric,
  commercial_fee numeric,
  due_day integer,
  late_fee_amount numeric,
  late_fee_grace_days integer,
  notes text
)
RETURNS public.billing_policies
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  saved public.billing_policies;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT private.caller_is_ops() THEN
    RAISE EXCEPTION 'Only committee staff can set billing policy';
  END IF;
  IF residential_fee IS NULL OR commercial_fee IS NULL OR due_day IS NULL THEN
    RAISE EXCEPTION 'Residential fee, commercial fee and due day are required';
  END IF;
  IF residential_fee < 0 OR commercial_fee < 0 OR coalesce(late_fee_amount, 0) < 0 THEN
    RAISE EXCEPTION 'Fee amounts cannot be negative';
  END IF;
  IF due_day < 1 OR due_day > 28 THEN
    RAISE EXCEPTION 'Due day must be between 1 and 28';
  END IF;

  UPDATE public.billing_policies SET is_active = false WHERE is_active;

  INSERT INTO public.billing_policies (
    residential_fee,
    commercial_fee,
    due_day,
    late_fee_amount,
    late_fee_grace_days,
    notes,
    is_active,
    created_by
  )
  VALUES (
    residential_fee,
    commercial_fee,
    due_day,
    coalesce(late_fee_amount, 0),
    coalesce(late_fee_grace_days, 0),
    nullif(btrim(coalesce(notes, '')), ''),
    true,
    auth.uid()
  )
  RETURNING * INTO saved;

  PERFORM private.write_audit(
    auth.uid(),
    'billing_policy_saved',
    'billing_policy',
    saved.id::text,
    jsonb_build_object('due_day', saved.due_day, 'currency', saved.currency)
  );

  RETURN saved;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_monthly_bills(
  period_year integer,
  period_month integer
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

  due := make_date(period_year, period_month, policy.due_day);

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
    period_year,
    period_month,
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
        AND b.period_year = period_year
        AND b.period_month = period_month
    );

  GET DIAGNOSTICS created_count = ROW_COUNT;

  PERFORM private.write_audit(
    auth.uid(),
    'bills_generated',
    'bill',
    period_year::text || '-' || lpad(period_month::text, 2, '0'),
    jsonb_build_object('created_count', created_count)
  );

  RETURN created_count;
END;
$$;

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
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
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

CREATE OR REPLACE FUNCTION public.record_bill_payment(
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

CREATE OR REPLACE FUNCTION public.record_advance_payment(
  target_member uuid,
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
  member public.members;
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

  SELECT m.* INTO member FROM public.members AS m WHERE m.id = target_member;
  IF member.id IS NULL THEN
    RAISE EXCEPTION 'Member not found';
  END IF;
  IF NOT member.is_active THEN
    RAISE EXCEPTION 'Cannot collect from an inactive member';
  END IF;

  INSERT INTO public.payments (
    member_id, amount, kind, method, notes, collected_by
  )
  VALUES (
    member.id,
    amount,
    'advance'::public.payment_kind,
    method,
    nullif(btrim(coalesce(notes, '')), ''),
    auth.uid()
  )
  RETURNING * INTO payment;

  INSERT INTO public.receipts (payment_id, member_id, receipt_number, issued_by)
  VALUES (
    payment.id,
    member.id,
    private.next_receipt_number(payment.collected_at),
    auth.uid()
  )
  RETURNING * INTO receipt;

  PERFORM private.write_audit(
    auth.uid(),
    'advance_recorded',
    'payment',
    payment.id::text,
    jsonb_build_object('receipt_number', receipt.receipt_number)
  );

  RETURN jsonb_build_object(
    'payment_id', payment.id,
    'receipt_number', receipt.receipt_number,
    'amount', payment.amount
  );
END;
$$;

ALTER TABLE public.billing_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_sequences ENABLE ROW LEVEL SECURITY;

CREATE POLICY billing_policies_select_staff
  ON public.billing_policies FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY bills_select_staff
  ON public.bills FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY bills_select_own
  ON public.bills FOR SELECT TO authenticated
  USING (member_id = private.caller_member_id());

CREATE POLICY payments_select_staff
  ON public.payments FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY payments_select_own
  ON public.payments FOR SELECT TO authenticated
  USING (member_id = private.caller_member_id());

CREATE POLICY receipts_select_staff
  ON public.receipts FOR SELECT TO authenticated
  USING (private.caller_is_staff());

CREATE POLICY receipts_select_own
  ON public.receipts FOR SELECT TO authenticated
  USING (member_id = private.caller_member_id());

REVOKE ALL ON TABLE public.billing_policies FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.bills FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.payments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.receipts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.receipt_sequences FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.billing_policies TO authenticated, service_role;
GRANT SELECT ON TABLE public.bills TO authenticated, service_role;
GRANT SELECT ON TABLE public.payments TO authenticated, service_role;
GRANT SELECT ON TABLE public.receipts TO authenticated, service_role;

GRANT ALL ON TABLE public.billing_policies TO postgres, service_role;
GRANT ALL ON TABLE public.bills TO postgres, service_role;
GRANT ALL ON TABLE public.payments TO postgres, service_role;
GRANT ALL ON TABLE public.receipts TO postgres, service_role;
GRANT ALL ON TABLE public.receipt_sequences TO postgres, service_role;

GRANT USAGE ON TYPE public.bill_status TO authenticated, service_role;
GRANT USAGE ON TYPE public.payment_kind TO authenticated, service_role;
GRANT USAGE ON TYPE public.payment_method TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.save_billing_policy(numeric, numeric, integer, numeric, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_billing_policy(numeric, numeric, integer, numeric, integer, text) TO authenticated;

REVOKE ALL ON FUNCTION public.generate_monthly_bills(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_monthly_bills(integer, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.refresh_overdue_bills() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refresh_overdue_bills() TO authenticated;

REVOKE ALL ON FUNCTION public.record_bill_payment(uuid, numeric, public.payment_method, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_bill_payment(uuid, numeric, public.payment_method, text) TO authenticated;

REVOKE ALL ON FUNCTION public.record_advance_payment(uuid, numeric, public.payment_method, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_advance_payment(uuid, numeric, public.payment_method, text) TO authenticated;

COMMIT;
